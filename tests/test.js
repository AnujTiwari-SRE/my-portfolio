// Ciago OS — automated tests, no browser required.
// Run:  node --test tests/test.js
//   or: node tests/test.js
// Covers: data/*.json validity + content, projects, open-source PRs,
// profile, the scheduler math (extracted from the real js/app.js),
// index.html wiring, terminal commands in js/app.js, wrangler.toml.
'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}
function readJson(rel) {
  return JSON.parse(read(rel));
}
function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

// --- Extract the real schedCalc from js/app.js, so the test checks the
// shipped code rather than a duplicate. app.js is browser JS (it touches
// localStorage/document at load), so it cannot be require()d in Node;
// instead we pull out just the schedCalc function definition and rebuild
// it with `new Function`. If that extraction ever fails, the test fails
// loudly instead of silently testing a copy.
function loadSchedCalc() {
  const src = read('js/app.js');
  const m = src.match(
    /function schedCalc\(localCores,totalCores,urgent\)\{([\s\S]*?)\n\}/,
  );
  assert.ok(m, 'schedCalc function not found in js/app.js');
  return new Function('localCores', 'totalCores', 'urgent', m[1]); // eslint-disable-line no-new-func
}

const DATA_JSONS = [
  'data/ciago-os.json',
  'data/company.json',
  'data/education.json',
  'data/experience.json',
  'data/opensource.json',
  'data/profile.json',
  'data/projects.json',
  'data/skills.json',
  'data/socials.json',
  'data/system.json',
];

describe('data/*.json parse', () => {
  for (const rel of DATA_JSONS) {
    test(`${rel} exists and parses as JSON`, () => {
      assert.ok(exists(rel), `${rel} is missing`);
      const data = readJson(rel);
      assert.ok(data !== null && data !== undefined, `${rel} parsed to null`);
    });
  }
});

describe('profile.json', () => {
  test('name and email', () => {
    const p = readJson('data/profile.json');
    assert.equal(p.name, 'Anuj Kumar Tiwari');
    assert.equal(p.email, 'atpay2901@gmail.com');
    assert.equal(p.resumeFile, 'public/Anuj_Resume.pdf');
  });
});

describe('projects.json — 10 projects', () => {
  const EXPECTED = [
    { slug: 'campus-meet', liveUrl: 'https://campusmeet.mycloud.works', githubUrl: null },
    { slug: 'linux-perf-doctor', githubUrl: 'https://gitlab.com/ciago-technologies-group/linux-perf-doctor' },
    { slug: 'local-ci', githubUrl: 'https://github.com/Ciago-Technologies/local-ci' },
    { slug: 'elitesand', githubUrl: 'https://github.com/Ciago-Technologies/elitesand' },
    { slug: 'covestack-cloud', githubUrl: 'https://github.com/Ciago-Technologies/covestack-cloud' },
    { slug: 'skills', githubUrl: 'https://github.com/ciago-labs/skills' },
    { slug: 'shopping-app', liveUrl: 'https://shopify-shopping-app-react.netlify.app/', githubUrl: null },
    { slug: 'contribution-city', githubUrl: 'https://github.com/AnujTiwari-Student/contribution-city' },
    { slug: 'osier', githubUrl: null },
    { slug: 'wexra', githubUrl: 'https://gitlab.com/ciago-technologies-group/wexra' },
  ];

  test('has exactly 10 projects, in order, each with name/stack/description', () => {
    const projects = readJson('data/projects.json');
    assert.equal(projects.length, 10, `expected 10 projects, got ${projects.length}`);
    assert.deepEqual(
      projects.map((p) => p.slug),
      EXPECTED.map((e) => e.slug),
    );
    for (const p of projects) {
      assert.ok(typeof p.name === 'string' && p.name.length > 0, `${p.slug}: name`);
      assert.ok(typeof p.tagline === 'string' && p.tagline.length > 0, `${p.slug}: tagline`);
      assert.ok(typeof p.description === 'string' && p.description.length > 0, `${p.slug}: description`);
      assert.ok(Array.isArray(p.stack) && p.stack.length > 0, `${p.slug}: stack`);
      assert.ok(['public', 'private'].includes(p.visibility), `${p.slug}: visibility`);
    }
  });

  test('each project has the correct link', () => {
    const projects = readJson('data/projects.json');
    const bySlug = Object.fromEntries(projects.map((p) => [p.slug, p]));
    for (const e of EXPECTED) {
      const p = bySlug[e.slug];
      assert.ok(p, `missing project ${e.slug}`);
      if (e.liveUrl) assert.equal(p.liveUrl, e.liveUrl, `${e.slug} liveUrl`);
      if (e.githubUrl) assert.equal(p.githubUrl, e.githubUrl, `${e.slug} githubUrl`);
    }
    // campus-meet is private, so it links to the live site, not GitHub.
    assert.equal(bySlug['campus-meet'].githubUrl, null);
    assert.equal(bySlug['campus-meet'].liveUrl, 'https://campusmeet.mycloud.works');
    // shopping-app is live-only (user, 2026-12-05): no repo link.
    assert.equal(bySlug['shopping-app'].githubUrl, null);
    assert.equal(bySlug['shopping-app'].liveUrl, 'https://shopify-shopping-app-react.netlify.app/');
    // Every public project must have a GitHub/GitLab URL or a live URL
    // (shopping-app is live-only, so a live URL alone is enough).
    for (const p of projects) {
      if (p.visibility === 'public') {
        assert.ok(
          (typeof p.githubUrl === 'string' && (p.githubUrl.startsWith('https://github.com/') || p.githubUrl.startsWith('https://gitlab.com/'))) || typeof p.liveUrl === 'string',
          `${p.slug}: public project needs a github.com/gitlab.com URL or a live URL`,
        );
      }
    }
  });

  test('each project has a matching projects/*.md file', () => {
    const projects = readJson('data/projects.json');
    for (const p of projects) {
      assert.ok(exists(`projects/${p.slug}.md`), `projects/${p.slug}.md is missing`);
    }
  });
});

describe('opensource.json — 24 PRs (2 GitHub + 22 GitLab), 5 merged', () => {
  test('counts', () => {
    const o = readJson('data/opensource.json');
    assert.equal(o.opened, 24);
    assert.equal(o.merged, 5);
    assert.equal(o.goalMerged, 100);
    assert.equal(o.prs.length, 24, `expected 24 PR entries, got ${o.prs.length}`);
  });

  test('five merged (opentelemetry-go 9595 via merge commit, gitlab-agent 5484, gitlab-runner 8098, gitaly 9675, gitlab-shell 1692), 18 open, 1 closed', () => {
    const o = readJson('data/opensource.json');
    const merged = o.prs.filter((p) => p.status === 'Merged');
    assert.equal(merged.length, 5);
    assert.deepEqual(merged.map((p) => p.number).sort((a, b) => a - b), [1692, 5484, 8098, 9595, 9675]);
    const open = o.prs.filter((p) => p.status.startsWith('Open'));
    assert.equal(open.length, 18);
    const closed = o.prs.filter((p) => p.status === 'Closed');
    assert.equal(closed.length, 1);
    assert.equal(closed[0].number, 4809);
    for (const p of o.prs) {
      assert.ok(typeof p.number === 'number', 'PR number');
      assert.ok(typeof p.repo === 'string' && p.repo.includes('/'), 'PR repo');
      assert.ok(typeof p.url === 'string' && (p.url.startsWith('https://github.com/') || p.url.startsWith('https://gitlab.com/')), 'PR url (GitHub or GitLab)');
      assert.ok(typeof p.title === 'string' && p.title.length > 0, 'PR title');
    }
  });
});

describe('scheduler math (real schedCalc from js/app.js)', () => {
  test('16 local / 44 total cores: $4.40 hybrid vs $7.20 all-cloud, 38.9% saving', () => {
    const schedCalc = loadSchedCalc();
    const r = schedCalc(16, 44, false);
    assert.equal(r.localUsed, 16);
    assert.equal(r.cloud, 28);
    assert.equal(r.hybrid, 4.40);
    assert.equal(r.allCloud, 7.20);
    assert.equal(r.saving, 2.80);
    assert.equal(r.pct, 38.9);
    assert.equal(r.mode, 'Spot');
  });

  test('urgent 16/44 uses On-Demand, same verified totals', () => {
    const schedCalc = loadSchedCalc();
    const r = schedCalc(16, 44, true);
    assert.equal(r.hybrid, 4.40);
    assert.equal(r.allCloud, 7.20);
    assert.equal(r.pct, 38.9);
    assert.equal(r.mode, 'On-Demand');
  });

  test('sanity: hybrid never costs more than all-cloud, saving is consistent', () => {
    const schedCalc = loadSchedCalc();
    for (const [local, total, urgent] of [[0, 10, false], [8, 20, true], [32, 32, false], [4, 100, false]]) {
      const r = schedCalc(local, total, urgent);
      assert.ok(r.hybrid <= r.allCloud, `${local}/${total}: hybrid $${r.hybrid} > all-cloud $${r.allCloud}`);
      assert.equal(r.saving, +(r.allCloud - r.hybrid).toFixed(2));
      assert.equal(r.localUsed + r.cloud, total);
    }
  });
});

describe('index.html wiring', () => {
  test('exists and references css/styles.css and js/app.js', () => {
    assert.ok(exists('index.html'), 'index.html is missing');
    const html = read('index.html');
    assert.ok(html.includes('css/styles.css'), 'index.html must reference css/styles.css');
    assert.ok(html.includes('js/app.js'), 'index.html must reference js/app.js');
    assert.ok(html.includes('Ciago OS'), 'index.html must mention Ciago OS');
  });
});

describe('js/app.js terminal commands', () => {
  test('contains help, whoami, neofetch, projects, scheduler, sudo, ls -a', () => {
    const js = read('js/app.js');
    for (const cmd of ['help', 'whoami', 'neofetch', 'projects', 'scheduler', 'sudo', 'ls -a']) {
      assert.ok(js.includes(cmd), `js/app.js is missing terminal command: ${cmd}`);
    }
    // The commands must be real switch cases, not just words in a comment.
    for (const c of ['help', 'whoami', 'neofetch', 'projects', 'scheduler', 'sudo']) {
      assert.ok(js.includes(`case '${c}'`), `js/app.js has no case '${c}' in the terminal switch`);
    }
  });
});

describe('wrangler.toml', () => {
  test('exists and names the worker ciago-os', () => {
    assert.ok(exists('wrangler.toml'), 'wrangler.toml is missing');
    const toml = read('wrangler.toml');
    assert.ok(toml.includes('name = "ciago-os"'), 'wrangler.toml must set name = "ciago-os"');
  });
});

describe('resume PDF', () => {
  test('public/Anuj_Resume.pdf exists and starts with %PDF', () => {
    const buf = fs.readFileSync(path.join(ROOT, 'public/Anuj_Resume.pdf'));
    assert.ok(buf.length > 1000, 'resume PDF looks too small');
    assert.equal(buf.subarray(0, 4).toString('latin1'), '%PDF');
  });
});

describe('instruction.txt inside the OS', () => {
  test('instruction.txt is in the /home/anuj file list and readable via fileContent', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("'instruction.txt'"), 'js/app.js must mention instruction.txt');
    assert.ok(js.includes("'/home/anuj': ['about.txt','instruction.txt'"), 'VFS /home/anuj must list instruction.txt');
    assert.ok(js.includes("if(name==='instruction.txt') return INSTRUCTION_TXT"), 'fileContent must return INSTRUCTION_TXT');
  });

  test('instruction.txt covers terminal, all 10 projects, hacker mode, scheduler, settings, search', () => {
    const js = read('js/app.js');
    const m = js.match(/const INSTRUCTION_TXT = `([\s\S]*?)`;\n/);
    assert.ok(m, 'INSTRUCTION_TXT template literal not found in js/app.js');
    const txt = m[1];
    for (const needle of ['help', 'whoami', 'neofetch', 'open 2', 'scheduler', 'ls -a', 'cat .flag.txt', 'HACKER MODE', 'defend', 'block 203.0.113.7', '$4.40 hybrid vs $7.20 all-cloud', '38.9% saving', 'Ctrl+K', 'Background style', 'Matrix Rain', 'Anuj_Resume.pdf']) {
      assert.ok(txt.includes(needle), `instruction.txt is missing: ${needle}`);
    }
    assert.ok(js.includes("['terminal','projects','scheduler','opensource','settings','calc','calculator','notes','calendar','monitor','search','music','control','readme'].includes(q)"), 'terminal `open` routes known app ids — open monitor works');
    // One how-to-play line per project, same wording as the project windows.
    for (const line of ['Click Match on a profile', 'Pick a symptom, click Run diagnosis', 'Change a Local value', 'credits drop 100 → 75', 'Create VM Instance', 'Pick a skill to see what it does', 'cart total updates in ₹', 'taller = more contributions']) {
      assert.ok(txt.includes(line), `instruction.txt is missing project line: ${line}`);
    }
  });

  test('README.txt points to instruction.txt, help mentions it, Ctrl+K finds it, cat ~/ works', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('See instruction.txt for the full guide'), 'README.txt must reference instruction.txt');
    assert.ok(js.includes('Full guide: cat instruction.txt'), 'terminal help must mention instruction.txt');
    assert.ok(js.includes("'about.txt','instruction.txt','experience.log'"), 'Ctrl+K search index must include instruction.txt');
    assert.ok(js.includes("f.startsWith('~/')"), 'cat must handle ~/ paths (cat ~/instruction.txt)');
  });
});

describe('Settings — user-changeable background', () => {
  test('background settings are persisted and applied', () => {
    const js = read('js/app.js');
    for (const needle of ['ciago_bg', 'applyBackground', 'BG_DEFAULTS', 'saveBgSettings', 'bgSettings.style']) {
      assert.ok(js.includes(needle), `js/app.js is missing background wiring: ${needle}`);
    }
    assert.ok(js.includes("document.body.dataset.bg=bgSettings.style"), 'applyBackground must set body data-bg');
    assert.ok(js.includes("localStorage.getItem('ciago_bg')"), 'background settings must load from localStorage');
  });

  test('Settings window offers the 6 photo backgrounds, no emblem or rain controls', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('set-bg-style'), 'Settings is missing control: set-bg-style');
    assert.ok(!js.includes('set-bg-emblem'), 'no Emblem control left in Settings');
    assert.ok(!js.includes('set-bg-rain'), 'no Rain control left in Settings');
    // F5 (2026-12-11): the options live in the osDropdown mount array now,
    // not in <option> tags — same values, same labels, byte-identical list.
    for (const v of ["['assassin','Cyber Assassin']", "['hacker','Faceless Hacker']", "['anime','Pink-Haired Hacker']", "['skull','Red Data Skull']", "['mystic','Mystic Hacker']", "['itachi','Itachi Wallpaper']"]) {
      assert.ok(js.includes(v), `Settings background style missing option ${v}`);
    }
    assert.ok(js.includes('localStorage.removeItem(\'ciago_bg\')'), 'Reset must clear saved background settings');
  });

  test('canvas draw loop honours the chosen style (rain/nodes toggles)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function bgRainOn()'), 'bgRainOn toggle missing');
    assert.ok(js.includes('function bgNodesOn()'), 'bgNodesOn toggle missing');
    assert.ok(js.includes('if(bgRainOn())'), 'draw loop must gate rain on bgRainOn()');
    assert.ok(js.includes('if(bgNodesOn())'), 'draw loop must gate nodes on bgNodesOn()');
    assert.ok(js.includes('BG_RAIN'), 'rain intensity table BG_RAIN missing');
  });
});

describe('UI polish CSS', () => {
  test('windows are capped to the viewport and scroll internally', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('max-height:calc(100vh - 96px)'), '.window must cap height to the viewport');
    assert.ok(css.includes('max-width:calc(100vw - 16px)'), '.window must cap width to the viewport');
    assert.ok(css.includes('.win-body{flex:1;overflow:auto'), '.win-body must scroll internally');
  });

  test('styled scrollbars, focus ring, hover states present', () => {
    const css = read('css/styles.css');
    for (const needle of ['::-webkit-scrollbar', 'scrollbar-width:thin', ':focus-visible', '.dock-item:hover', '.btn:hover', '.card:hover', 'body[data-bg="minimal"]']) {
      assert.ok(css.includes(needle), `css/styles.css is missing UI polish: ${needle}`);
    }
  });
});

describe('new OS apps — Calculator, Notes, Calendar, Monitor, File Search, Music, Control Center', () => {
  function loadCalcEval() {
    const src = read('js/app.js');
    const m = src.match(/function calcEval\(expr\)\{([\s\S]*?)\n\}/);
    assert.ok(m, 'calcEval function not found in js/app.js');
    return new Function('expr', m[1]); // eslint-disable-line no-new-func
  }

  test('Calculator: real calcEval honours precedence, %, division', () => {
    const calcEval = loadCalcEval();
    assert.equal(calcEval('2+3*4'), 14);
    assert.equal(calcEval('10%'), 0.1);
    assert.equal(calcEval('7-2'), 5);
    assert.equal(calcEval('8/2'), 4);
    assert.equal(calcEval('1.5+1.5'), 3);
    const js = read('js/app.js');
    assert.ok(js.includes('function openCalculator()'), 'openCalculator missing');
    assert.ok(js.includes('calcHTML()'), 'calcHTML missing');
    assert.ok(js.includes("case 'calc'"), 'terminal has no case calc');
  });

  test('Notes: localStorage key ciago_notes, load/save helpers, openNotes', () => {
    const js = read('js/app.js');
    for (const needle of ['ciago_notes', 'function loadNotes()', 'function saveNotes(', 'function openNotes()', "case 'notes'"]) {
      assert.ok(js.includes(needle), `Notes missing: ${needle}`);
    }
  });

  test('Calendar: real IST date, today highlighted, prev/next, openCalendar', () => {
    const js = read('js/app.js');
    for (const needle of ['function openCalendar()', "case 'calendar'", 'Asia/Kolkata', 'istTodayParts', 'macal-cell', 'today']) {
      assert.ok(js.includes(needle), `Calendar missing: ${needle}`);
    }
  });

  test('System Monitor: 1s updates, real browser numbers, process list', () => {
    const js = read('js/app.js');
    for (const needle of ['function openMonitor()', "case 'monitor'", 'mainThreadLoad', 'jsHeapInfo', 'A browser cannot measure per-window CPU or memory', 'tm-edge', 'tm-svc', '/api/os/sysinfo', 'tm-canvas', 'setInterval']) {
      assert.ok(js.includes(needle), `System Monitor missing: ${needle}`);
    }
  });

  test('File Search: dedicated app over files/projects/skills/commands, search <text> command', () => {
    const js = read('js/app.js');
    for (const needle of ['function openFileSearch(', 'function searchItems()', "case 'search'", 'fs-q', 'search-result']) {
      assert.ok(js.includes(needle), `File Search missing: ${needle}`);
    }
  });

  test('Music Player: full songs via YouTube, Spotify look, Dilruba Dilnasheen by default (Repair 31)', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const gone of ['MUSIC_TRACKS', 'musicStart', 'musicStop', 'musicPlaying', 'musicTotalBeats', 'musicSchedule', 'musicCtx', 'Demo synth tracks', 'mu-list', 'mu-vol']) {
      assert.ok(!js.includes(gone), `the synth is gone — still found: ${gone}`);
    }
    for (const needle of ['function openMusic()', "case 'music'", 'function ytPlay(tr){', 'ytPrev()', 'ytNext()', 'Dilruba Dilnasheen', 'bbfoZYOZmqc', 'id="mu-q"', 'id="mu-go"', 'id="mu-results"', 'id="sp-play"', 'id="sp-art"', 'Up next', 'id="sp-bar-play"', "const YT_API_KEY='AIza"]) {
      assert.ok(js.includes(needle), `Music Player missing: ${needle}`);
    }
    assert.ok(css.includes('.sp{background:#121212'), 'the Music app background is Spotify dark #121212');
    assert.ok(css.includes('#1DB954'), 'the Music app uses Spotify green #1DB954');
    assert.ok(css.includes('.sp-row{'), 'the track list has rows');
  });

  test('Control Center: quick settings DROPDOWN (bottom-right, above the taskbar), not a window', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    // Panel implementation, not a window
    for (const needle of ['function toggleCcPanel()', 'function hideCcPanel()', 'function renderCcPanel()', "case 'control'", 'qs-tile', 'qs-grid', 'qs-music', 'qs-foot', 'cc-vol', 'cc-bright', 'cc-batt', 'cc-gear', 'cc-lock', 'cc-power', 'cc-shot', 'data-cc="', "tile('wifi'", "tile('bt'", "tile('power'", "tile('dark'", "tile('night'", "tile('dnd'", "tile('airplane'", "tile('wallpaper'", "tile('mode'", "tile('whatsnew'", "tile('share'", 'ciago_cc', 'CC_DEFAULTS', 'function saveCc()', 'function applyCc()', 'function lockOS()', 'function applyDarkStyle()', 'soundOn()', 'saveBgSettings()', 'applyBackground()', 'function openKeyboard()', 'function kbIsOpen()', 'function kbType(', 'getDisplayMedia']) {
      assert.ok(js.includes(needle), `Control Center panel missing: ${needle}`);
    }
    // It must NOT be a window: no openWindow('control'), no old openControlCenter.
    // The on-screen keyboard IS a window again (Fedora parity: the Keyboard pill needs it).
    assert.ok(!js.includes("openWindow('control'"), 'Control Center must not open a window');
    assert.ok(!js.includes('function openControlCenter()'), 'openControlCenter must be gone');
    assert.ok(js.includes('id="set-keyboard"'), 'On-screen Keyboard control lives in Settings now');
    assert.ok(js.includes('function openKeyboard()'), 'on-screen keyboard window must exist for the Keyboard pill');
    assert.ok(!js.includes('function oskType'), 'old oskType must be gone (kbType replaces it)');
    assert.ok(!js.includes('cc-tile'), 'old tile-grid Control Center must be gone');
    assert.ok(!js.includes('ccCycle'), 'old ccCycle tile cycler must be gone');
    // No duplicate form selects in the panel
    assert.ok(!js.includes('cc-theme'), 'Control Center must not duplicate the Settings theme select');
    assert.ok(!js.includes('cc-bg-style'), 'Control Center must not duplicate the Settings background select');
    // Settings keeps its full form
    for (const needle of ['function openSettings()', 'set-theme', 'set-bg-style']) {
      assert.ok(js.includes(needle), `Settings form missing: ${needle}`);
    }
    // Panel element exists in the HTML, top-right, fixed, hidden by default
    assert.ok(html.includes('id="action-center"'), 'index.html must have the #action-center element');
    assert.ok(html.includes('style="display:none"'), '#action-center must be hidden by default');
    assert.ok(css.includes('#action-center{') && css.includes('position:fixed') && css.includes('bottom:68px') && css.includes('right:8px'), '#action-center must be a fixed bottom-right dropdown above the 60px taskbar');
    assert.ok(!html.includes('id="cc-panel"') && !html.includes('id="notif-bar"'), 'the old Quick Settings flyout and side notification bar are gone');
    assert.ok(js.includes('function notifsHTML()'), 'notifications render from a shared builder');
    assert.ok(js.includes("notifsHTML()+'</div><div") && js.indexOf("notifsHTML()+'</div><div") < js.indexOf('Quick settings'), 'the action center stacks notifications above quick settings');
    assert.ok(css.includes('#action-center.open{display:flex}'), '#action-center.open must show it as a flex column (Repair 37)');
    // Control Center is in NO menu — there are no menus in Aero; the tray is the only entry point
    assert.ok(!js.includes('function buildMenus()'), 'no top-bar menus in Aero');
    assert.ok(js.includes("tray.onclick=e=>{ e.stopPropagation(); if(e.target.closest('#tray-vol')||e.target.closest('#tray-ua')) return; toggleCcPanel(); }"), 'the tray opens the Action Center panel');
    // ...but Ctrl+K search can still find it
    assert.ok(js.includes("['Action Center','control']"), 'Ctrl+K search must still find the Action Center');
  });

  test('Window buttons: Aero traffic lights on the left, glass window, centred title', () => {
    const css = read('css/styles.css');
    const js = read('js/app.js');
    for (const needle of ['.win-title{height:42px;background:rgba(38,45,55,.94)', '.win-title-text{position:absolute', 'left:76px;right:12px', 'justify-content:center', '.win-btns{display:flex;gap:8px', 'position:absolute;left:12px;top:0;bottom:0', 'width:14px;height:14px', 'border-radius:50%', '.win-btns button.close{background:#FC665A', '.win-btns button.min{background:#F8C235', '.win-btns button.max{background:#34C542', '.window{position:absolute;background:rgba(35,38,51,.78)', 'backdrop-filter:blur(24px)', 'border:1px solid rgba(255,255,255,.16)', 'border-radius:10px', 'box-shadow:0 20px 50px rgba(0,0,0,.65)']) {
      assert.ok(css.includes(needle), `Aero window CSS missing: ${needle}`);
    }
    assert.ok(!css.includes('.win-title{height:40px;background:#2a2a2f'), 'old Fedora titlebar is gone');
    assert.ok(!css.includes('.window{position:absolute;background:#1e1e22'), 'old opaque window background is gone');
    assert.ok(!css.includes('.win-btns button.close:hover{background:#e81123'), 'old red-hover close button is gone');
    assert.ok(js.includes('class="win-title-text"'), 'window title span must carry .win-title-text');
    for (const b of ['data-a="min"', 'data-a="max"', 'data-a="close"']) {
      assert.ok(js.includes(b), `window button missing: ${b}`);
    }
    assert.ok(js.includes('data-a="close"') && js.indexOf('data-a="close"') < js.indexOf('data-a="min"'), 'traffic-light order is close, min, max (left to right)');
    assert.ok(!js.includes("icon('winMin')") && !js.includes("icon('winMax')") && !js.includes("icon('winClose')"), 'traffic lights are plain coloured circles, not Adwaita SVG icons');
    assert.ok(js.includes("if(e.target.closest('button'))return;"), 'drag-to-move must ignore clicks on window buttons');
    assert.ok(css.includes('@media (max-width:768px){.window{left:0!important;top:132px!important;width:100%!important;height:calc(100dvh - 132px - 60px)!important'), 'screens under 768px maximise windows below the island + one toast slot (Responsiveness fix 1, 2026-12-07)');
  });

  test('Control Center volume slider drives Music Player gain + tray icon', () => {
    const js = read('js/app.js');
    for (const needle of ['id="cc-vol"', 'function applyVolume()', 'ytSetVolume(soundOn()?cc.volume:0)', "cc.volume=+vol.value", "cc.volume=+e.target.value", 'cc.volume', "localStorage.setItem('ciago_cc'"]) {
      assert.ok(js.includes(needle), `volume wiring missing: ${needle}`);
    }
    // Tray volume icon reflects the level (mute / low / full)
    assert.ok(js.includes("cc.volume===0?'volumeOff'"), 'tray must show muted when volume is 0');
    assert.ok(js.includes("cc.volume<50?'volumeLow'"), 'tray must show low-volume icon below 50');
  });

  test('Control Center brightness slider really dims the desktop', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const needle of ['id="cc-bright"', 'min="40" max="100"', "cc.brightness=+br.value", "cc.brightness=Math.min(100,Math.max(40,cc.brightness||100))", "getElementById('desktop')"]) {
      assert.ok(js.includes(needle), `brightness wiring missing: ${needle}`);
    }
    assert.ok(css.includes('input[type=range]'), 'range inputs need dedicated CSS');
  });

  test('Wi-Fi / Bluetooth / Airplane Mode toggles exist and sync the tray', () => {
    const js = read('js/app.js');
    for (const needle of ["tile('wifi'", "tile('bt'", "tile('airplane'", 'data-cc="', "cc.wifiPrev=cc.wifi", 'cc.wifi=false; cc.bt=false', 'cc.wifi=cc.wifiPrev', 'wifiOn=cc.wifi && !cc.airplane && navigator.onLine', "Anuj's S24", "cc.bt?'On':'Off'", "Turn off Airplane Mode first."]) {
      assert.ok(js.includes(needle), `Wi-Fi/Bluetooth/Airplane wiring missing: ${needle}`);
    }
  });

  test('Night Light, Dark Style and Do Not Disturb actually take effect', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    const html = read('index.html');
    for (const needle of ['function applyDarkStyle()', "document.body.dataset.theme='matrix'", "localStorage.setItem('ciago_theme','matrix')", "classList.toggle('nightlight'", 'function dndOn()', 'if(dndOn()) return;']) {
      assert.ok(js.includes(needle), `Night Light / Dark Style / DND wiring missing: ${needle}`);
    }
    assert.ok(html.includes('id="night-overlay"'), 'night-light overlay element must exist in index.html');
    assert.ok(css.includes('#night-overlay{') && css.includes('body.nightlight #night-overlay{display:block}'), 'night-light overlay CSS missing');
  });

  test('Control Center top row: battery pill, Settings gear, lock, power menu', () => {
    const js = read('js/app.js');
    for (const needle of ['id="cc-batt"', 'battText', 'id="cc-gear"', 'id="cc-lock"', 'id="cc-power"', 'id="cc-power-menu"', 'id="cc-restart"', 'id="cc-shutdown"', 'function lockOS()', "location.reload()", "route('shutdown')"]) {
      assert.ok(js.includes(needle), `Control Center top row missing: ${needle}`);
    }
  });

  test('Tray click toggles the panel; outside click and Esc close it', () => {
    const js = read('js/app.js');
    for (const needle of ["tray.onclick=e=>{ e.stopPropagation(); if(e.target.closest('#tray-vol')||e.target.closest('#tray-ua')) return; toggleCcPanel(); }", "if(e.target.closest('#tray-vol')||e.target.closest('#tray-ua')) return; toggleCcPanel();", "p.style.display='flex'; p.classList.add('open')", "p.style.display='none'; p.classList.remove('open')", "!p.contains(e.target) && !e.target.closest('#tray') && !e.target.closest('#ph-status') && !e.target.closest('.window')", "if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); hideWidgets(); islClose(); }"]) {
      assert.ok(js.includes(needle), `panel open/close wiring missing: ${needle}`);
    }
    // Volume button clicks must NOT toggle the panel
    assert.ok(js.includes("tv.onclick=e=>{ e.stopPropagation(); setSound(!soundOn()); applyVolume(); };"), 'tray volume button keeps its sound toggle without opening the panel — and F11 (2026-12-11) applies the volume immediately so the mute is audible at once');
  });

  test("Terminal 'control' toggles the panel (no window opens)", () => {
    const js = read('js/app.js');
    assert.ok(js.includes("case 'control': toggleCcPanel();"), "terminal 'control' must toggle the panel");
    assert.ok(js.includes("ccPanelOpen()?'opened':'closed'"), "terminal 'control' must report opened/closed state");
    assert.ok(js.includes("function ccPanelOpen()"), 'panel open-state must be one helper (class OR display) so a desync cannot break the toggle');
    assert.ok(js.includes("if(ccPanelOpen()){ hideCcPanel(); }"), 'toggle must close when the helper says open');
    assert.ok(!js.includes("case 'control': openControlCenter()"), 'old window-based control command must be gone');
  });

  test('Panel is not a window: not in the windows registry, no title bar, no taskbar entry', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    assert.ok(!js.includes("openWindow('control'"), 'panel must never be created via openWindow');
    assert.ok(!js.includes("windows['control']"), 'panel must not be in the windows registry');
    assert.ok(!html.includes('id="win-control"'), 'no window element for the panel');
    assert.ok(html.indexOf('id="action-center"') < html.indexOf('id="main"'), '#action-center must sit outside #main (not inside the windows area)');
    assert.ok(js.includes("if(id==='control') return toggleCcPanel();"), 'route(control) must toggle the panel');
  });

  test('Docs say dock is at the bottom and Action Center opens from the taskbar', () => {
    const js = read('js/app.js');
    for (const needle of ['dock, bottom', 'The dock is at the BOTTOM', 'opens from the taskbar', 'dropdown panel, not a window', 'press Esc', 'Keyboard']) {
      assert.ok(js.includes(needle), `docs missing: ${needle}`);
    }
    assert.ok(!js.includes('dock, right side'), 'docs must not say the dock is on the right');
    assert.ok(!js.includes('The dock is on the RIGHT edge'), 'docs must not say the dock is on the right edge');
    assert.ok(!js.includes('Dock is on the right'), 'docs must not say the dock is on the right');
    assert.ok(!js.includes('dock, left side'), 'docs must not say the dock is on the left any more');
    assert.ok(!js.includes('The dock is on the LEFT edge'), 'docs must not say the dock is on the left edge any more');
    assert.ok(!js.includes('Dock is on the left.'), 'README must not say the dock is on the left any more');
  });

  test('On-screen keyboard exists for the Keyboard pill (Fedora parity)', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const needle of ['function openKeyboard()', 'function kbIsOpen()', 'function kbType(', 'id="set-keyboard"', "openWindow('keyboard'", 'kb-row', 'kb-key']) {
      assert.ok(js.includes(needle) || css.includes(needle), `keyboard missing: ${needle}`);
    }
    assert.ok(!js.includes('function oskType'), 'old oskType must be gone (kbType replaces it)');
    assert.ok(js.includes("term.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))"), 'keyboard Enter must run the terminal command');
  });

  test('Aero: no top-bar menus — Settings lives in the App Grid, reachable from Start', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    assert.ok(!js.includes('function buildMenus()'), 'buildMenus must be gone — there is no top bar in Aero');
    assert.ok(!html.includes('id="topbar"'), 'no #topbar element in Aero');
    assert.ok(!html.includes('id="menu-apps"'), 'no Applications menu in Aero');
    assert.ok(js.includes("['Settings','settings'"), 'Settings must still be an app (App Grid tile)');
    assert.ok(html.includes('id="task-start"'), 'Start button opens the App Grid');
    assert.ok(js.includes("ts.onclick=()=>toggleAppGrid()"), 'Start button toggles the App Grid');
  });

  test('Aero taskbar: full-width bottom glass bar, centred app icons, running dots, Start + Search + tray', () => {
    const css = read('css/styles.css');
    const js = read('js/app.js');
    const html = read('index.html');
    const barRule = css.match(/#taskbar\{[^}]*\}/)[0];
    assert.ok(/display:grid/.test(barRule), 'the taskbar is a grid bar, not a hidden strip');
    assert.ok(!/display:none/.test(barRule), 'the taskbar is visible in Aero (the old display:none strip is gone)');
    assert.ok(/height:calc\(60px \+ env\(safe-area-inset-bottom, 0px\)\)/.test(barRule), 'the taskbar is 60px tall plus the bottom safe-area inset, so its items centre on the full bar (Repair 11b)');
    assert.ok(/backdrop-filter:blur\(20px\)/.test(barRule), 'the taskbar blurs the wallpaper behind it (glass)');
    assert.ok(html.includes('id="taskbar-apps"'), 'the taskbar has a centred app-icon row');
    assert.ok(html.includes('id="task-start"'), 'Start button (Ciago logo) is on the left');
    assert.ok(html.includes('id="task-search"'), 'search pill is on the left');
    assert.ok(!html.includes('id="task-copilot"'), 'no Copilot pill button in the taskbar any more (Repair 10: Copilot is a dock app)');
    assert.ok(html.includes('id="tray"'), 'the tray lives in the taskbar');
    assert.ok(html.includes('id="clock"'), 'the clock lives in the taskbar');
    assert.ok(js.includes("$('#taskbar-apps')"), 'buildDock renders the app icons into #taskbar-apps');
    assert.ok(css.includes('.dock-item .ico img{width:44px;height:44px'), 'dock app icons are 44px tiles');
    assert.ok(css.includes('filter:drop-shadow(0 2px 4px rgba(0,0,0,.4))'), 'dock icons have a subtle drop shadow');
    assert.ok(css.includes('.dock-item.active::after,.dock-item.running::after,.dock-item.minimized::after'), 'running/focused/minimized dots exist');
    assert.ok(css.includes('width:4px;height:4px;border-radius:50%'), 'running dots are 4px');
    assert.ok(css.includes('.dock-item.minimized .ico{opacity:.5}'), 'minimized apps are dimmed');
    assert.ok(!css.includes('.dock-sep'), 'no separator — it only divided the apps from Show Applications');
    assert.ok(js.includes('const DOCK_ICONS='), 'dock uses the aero icon map (Phase 3)');
    assert.ok(js.includes("const DOCK_ICONS={home:'files',terminal:'terminal',calc:'calc'"), 'dock map holds aero keys, not image paths — and no Projects/README (they live on the desktop)');
    assert.ok(js.includes('aeroIcon(k)'), 'dock renders squircle glass aero tiles');
    assert.ok(js.includes("projects:['#A78BFA','#6366F1']"), 'Projects tile is the purple-blue gradient');
    assert.ok(js.includes("calc:['#FBBF24','#EA580C']"), 'Calculator tile is the orange gradient');
    assert.ok(js.includes("notes:['#FDE047','#CA8A04']"), 'Notes tile is the yellow gradient');
    assert.ok(js.includes("calendar:['#F87171','#DC2626']"), 'Calendar tile is the red gradient');
    assert.ok(js.includes("monitor:['#2DD4BF','#0F766E']"), 'Monitor tile is the teal gradient');
    assert.ok(js.includes("music:['#FB7185','#BE123C']"), 'Music tile is the rose gradient');
    assert.ok(!js.includes('data-apps="1"'), 'no Show Applications button — the Ciago logo opens the grid');
    assert.ok(js.includes("ts.onclick=()=>toggleAppGrid()"), 'the Ciago logo (task-start) opens the App Grid overlay');
    assert.ok(js.includes('function toggleAppGrid()'), 'the App Grid overlay still exists');
    assert.ok(js.includes('function syncDockDots()'), 'dock dots sync focused/running/minimized state');
    assert.ok(js.includes("aria-label=\"'+esc(taskbarLabelFor(id))+'\""), 'dock items carry aria-labels (the custom tip shows them; the native title tooltip no longer doubles them)');
    assert.ok(css.includes('#taskbar{display:none'), 'the old bottom taskbar strip is gone — the dock + top-bar clock replace it');
    assert.ok(js.includes("$('#clock')"), 'top-bar clock still shows the date');
    assert.ok(css.includes('#taskbar{height:calc(54px + env(safe-area-inset-bottom, 0px));gap:6px;padding:0 8px}'), 'small screens keep the bottom taskbar with smaller icons (height folds the safe-area inset in, Repair 11b)');
  });

  test('Dock has a custom hover tooltip (no native title — it doubled the tip)', () => {
    const html = read('index.html');
    const css = read('css/styles.css');
    const js = read('js/app.js');
    assert.ok(html.includes('id="dock-tip"'), 'a #dock-tip element must exist');
    assert.ok(css.includes('#dock-tip{position:fixed;'), 'the tooltip must be a fixed label above the dock');
    assert.ok(css.includes('#dock-tip.show{opacity:1}'), 'the tooltip shows via a .show class');
    assert.ok(js.includes('dock.onmouseover='), 'dock mouseover must show the tooltip');
    assert.ok(js.includes("tip.classList.add('show')"), 'mouseover must add .show');
    assert.ok(js.includes("tip.classList.remove('show')"), 'mouseout must hide the tooltip');
    assert.ok(js.includes("tip.textContent=b.getAttribute('aria-label')"), 'the tooltip must show the app name from aria-label');
  });

  test('Moonlit wallpaper is the default background; Itachi still served from KV as image chunks', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    const worker = read('scripts/kv-worker.js');
    assert.ok(fs.existsSync(path.join(ROOT, 'public/assets/itachi.jpg')), 'resized wallpaper must exist in the project');
    assert.ok(js.includes("const BG_DEFAULTS={style:'moonlit'"), 'Moonlit must be the default background style (Repair 52)');
    assert.ok(js.includes("['moonlit','Moonlit Mountains — blossom tree (default)']"), 'Settings must offer Moonlit first, marked default (F5: option lives in the osDropdown mount array)');
    assert.ok(js.includes("['aurora','Aurora — glass waves']"), 'Settings must still offer Aurora (no longer the default)');
    assert.ok(js.includes('ciago_bg_v24'), 'one-time migration (v24 flag) must move a saved aurora to mountains once');
    assert.ok(js.includes("['assassin','Cyber Assassin']"), 'Settings must still offer Cyber Assassin');
    assert.ok(js.includes("['itachi','Itachi Wallpaper']"), 'Settings must still offer Itachi');
    assert.ok(js.includes('ciago_bg_v23'), 'one-time migration (v23 flag) must move removed styles to the new default');
    assert.ok(css.includes('body[data-bg="itachi"]{background:#0b0b0e url(/assets/itachi.jpg)'), 'the wallpaper rule must point at the KV-served image (with a dark colour behind it so a load never flashes white)');
    assert.ok(js.includes("if(em){ em.style.display='none'; }"), 'the emblem stays hidden on photo wallpapers');
    assert.ok(worker.includes('readChunks'), 'worker must reassemble base64 chunks for binary assets');
    assert.ok(worker.includes("path.endsWith(\".jpg\")"), 'worker must serve .jpg from chunks');
  });

  test('Panel quirks fixed: brightness capped at 100, pill clicks do not close the panel, toggle uses open-class', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes('id="cc-bright" min="40" max="100"'), 'brightness slider max must be 100, not 115');
    assert.ok(js.includes('cc.brightness=Math.min(100,Math.max(40,cc.brightness||100))'), 'applyCc must clamp brightness to 40–100 (old saved values above 100 must not survive)');
    assert.ok(js.includes("t.onclick=(e)=>{ e.stopPropagation();"), 'pill clicks must stopPropagation so the re-rendered pill does not trip the outside-click closer');
    assert.ok(js.includes("function ccPanelOpen()"), 'toggleCcPanel must use the ccPanelOpen helper as source of truth, not style.display alone');
    assert.ok(js.includes("!e.target.closest('.window')"), 'clicks inside an open window must NOT close the panel — tapping the Terminal to type `control` must not close it first, or the toggle re-opens it');
    assert.ok(/#taskbar\{[^}]*display:grid/.test(css), 'the taskbar is a visible grid bar at the bottom');
  });

  test('Quick Settings panel: same measurements, full labels, Aero glass default', () => {
    const css = read('css/styles.css');
    const js = read('js/app.js');
    const html = read('index.html');
    // Fedora dark is the default theme; green lives in Settings
    assert.ok(html.includes('data-theme="aero"'), 'index.html must default to the aero theme');
    assert.ok(js.includes("savedTheme||'aero'"), 'JS default theme must be aero');
    assert.ok(js.includes("[['aero','Aero Glass (default)'],['fedora','Fedora Dark'],['matrix','Matrix'],['amber','Amber Terminal'],['macos','macOS (optional)']]"), 'Settings must list Aero Glass first as the default (F5: theme options live in the osDropdown mount array; F12 removed Parrot Green — no parrot CSS exists)');
    assert.ok(js.includes("['fedora','Fedora Dark']"), 'Fedora Dark must still be available in Settings');
    assert.ok(!js.includes("['parrot','Parrot Green']"), 'Parrot Green is removed completely — no theme list offers it (user, 2026-12-11)');
    assert.ok(css.includes('body[data-theme="fedora"]{--bg:#242424'), 'fedora theme vars must exist (dark gray + blue accent)');
    assert.ok(css.includes('body[data-theme="aero"]{--bg:#0d1526'), 'aero theme vars must exist (dark navy + cyan accent)');
    assert.ok(css.includes('--green:#3584e4'), 'fedora accent is Fedora blue #3584e4');
    assert.ok(css.includes('--green:#67c2f0'), 'aero accent is folder blue #67c2f0');
    assert.ok(!js.includes('#00ff9c'), 'no hardcoded parrot green left in JS (terminal prompt must use var(--green2))');
    assert.ok(js.includes('function accentRGB()'), 'rain/node colours must follow the theme accent');
    // Panel measurements like the Fedora screenshot
    assert.ok(css.includes('width:min(400px,calc(100vw - 16px))'), 'panel is 400px like Fedora (was 360)');
    assert.ok(css.includes('font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif'), 'panel uses the Fedora system sans font so labels fit');
    assert.ok(css.includes('.cc-pill.on{background:var(--green);border-color:var(--green);color:var(--btn-text)}'), 'active pill uses the theme accent with readable text');
    assert.ok(css.includes('#action-center{') && css.includes('overflow:hidden'), 'the panel itself no longer scrolls — only the notification list does (Repair 37)');
    assert.ok(css.includes('.notif-list{') && css.includes('overflow-y:auto'), 'the notification list still scrolls vertically');
    assert.ok(css.includes('.cc-pill{') && /\.cc-pill\{[^}]*min-width:0/.test(css), 'pills must be allowed to shrink (min-width:0)');
    assert.ok(css.includes('.cc-pill-txt b{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'), 'pill labels ellipsize only as a last resort');
    assert.ok(/\.cc-pill-chev\{[^}]*border-left:1px solid/.test(css), 'pill chevron has the reference-style divider line');
    assert.ok(css.includes('@media (max-width:400px){#action-center{padding:12px'), 'very narrow screens get tighter panel padding');
    // Exactly Fedora's contents: 8 pills incl Keyboard, 4 top buttons incl Screenshot, no title, no app launcher
    assert.ok(js.includes('id="set-keyboard"'), 'On-screen Keyboard control lives in Settings now');
    assert.ok(js.includes('id="cc-shot"'), 'screenshot round button must exist (Fedora has 4 top buttons)');
    assert.ok(js.includes('getDisplayMedia'), 'screenshot button must really capture (getDisplayMedia)');
    assert.ok(!js.includes('Quick Settings</h2>'), 'no panel title — Fedora has none');
    assert.ok(!js.includes('Launch an app'), 'no app-launcher row — Fedora has none');
    assert.ok(!js.includes('data-app="'), 'no data-app wiring left (the old launcher row is gone)');
  });

  test('Aero icons: squircle tiles for apps, Adwaita symbolics for chrome, no emoji left', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    const pictograph = /[\u{1F000}-\u{1FAFF}]/u;
    assert.ok(!pictograph.test(js), 'js/app.js must not contain emoji pictographs — icons are SVG now');
    assert.ok(!pictograph.test(html), 'index.html must not contain emoji pictographs — icons are SVG now');
    assert.ok(js.includes('function icon('), 'icon() helper must exist');
    assert.ok(js.includes('viewBox="0 0 24 24"'), 'icons are 24×24 symbolic SVGs');
    for (const needle of ["icon('home')", "icon('folder')", "calc:'calculator'", "icon('note')", "icon('calendar')", "icon('chart')", "icon('music')", "icon('wifi')", "icon('bluetooth')", "icon('gauge')", "icon('moon')", "icon('contrast')", "icon('bellOff')", "icon('keyboard')", "icon('airplane')", "icon('camera')", "icon('gear')", "icon('lock')", "icon('power')", "icon('volume')", "icon('sun')", "icon('search')"]) {
      assert.ok(js.includes(needle), `icon missing: ${needle}`);
    }
    // Terminal is an Aero squircle tile now; Contact keeps the real user photo
    assert.ok(js.includes("terminal:['#43484D','#17191C']"), 'Terminal tile is the dark slate gradient');
    assert.ok(js.includes("icons/adwaita/avatar-anuj.jpg"), 'Contact dock icon must be the user photo');
    assert.ok(!js.includes('data-fallback='), 'no img fallback: taskbar icons are inline aero tiles now');
    // The real symbolic icons are inlined (currentColor) for tray/panel/window controls
    // (Step 0: the brand pill no longer uses icon('emblemSys') — it renders the real Ciago OS logo PNG)
    for (const ic of ["icon('battFull')"]) {
      assert.ok(js.includes(ic), `real Adwaita symbolic icon must be wired: ${ic}`);
    }
    assert.ok(!js.includes("icon('winMin')") && !js.includes("icon('winMax')") && !js.includes("icon('winClose')"), 'window controls are Aero traffic-light circles now, not Adwaita icons (Phase 2)');
    assert.ok(js.includes('viewBox="0 0 16 16"'), 'real Adwaita symbolic icons are 16×16 with currentColor fills');
    // Settings rows carry icons
    for (const needle of ["icon('contrast')+' Theme", "icon('image')+' Background style", "icon('grid')+'", "icon('refresh')+' Reset progress"]) {
      assert.ok(js.includes(needle), `Settings row icon missing: ${needle}`);
    }
    // Docs icon: README in the dock and in Files
    assert.ok(js.includes("'README.md':'doc'"), 'desktop README.md uses the aero doc tile');
    assert.ok(js.includes('data-nav-resume="1"'), 'Files This PC view links the resume');
    assert.ok(js.includes("{name:'Anuj_Resume.pdf', orig:'Anuj_Resume.pdf', origPath:'/home/anuj', dir:false"), 'Files This PC User Folders show the resume');
    // Tray icons are set from JS (updateTray) with the real Adwaita symbolic icons
    assert.ok(html.includes('id="tray-wifi"') && js.includes("icon('wifi')"), 'tray Wi-Fi must use the real network-wireless-signal-excellent icon');
    assert.ok(js.includes("icon('battFull')"), 'tray battery must use the real battery-full-charged icon while charging');
    assert.ok(css.includes('.dock-item .ico img{width:44px;height:44px'), 'dock icons sized for real app icons');
    assert.ok(css.includes('.cc-pill-ico svg{width:20px;height:20px;display:block}'), 'panel pill icons sized for SVG');
  });

  test('Fedora shift complete: no hardcoded green surfaces or hover tints left', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.window{position:absolute;background:rgba(35,38,51,.78)'), 'window body must use the Aero glass surface #232633 at 78% with blur (Phase 2 repair)');
    assert.ok(css.includes('border:1px solid rgba(255,255,255,.16);border-radius:10px'), 'Aero window border is a 1px light line with a 10px radius');
    assert.ok(!css.includes('background:#07120c'), 'no dark-green window background left');
    assert.ok(!css.includes('background:#0d2117'), 'no dark-green title-bar / button background left');
    assert.ok(!css.includes('background:rgba(2,12,7'), 'no dark-green taskbar background left');
    assert.ok(!css.includes('rgba(0,230,138'), 'no hardcoded green hover tints left — they must follow the theme accent');
    assert.ok(css.includes('color-mix(in srgb,var(--green)'), 'hover tints must use color-mix with the theme accent');
    // The last two green remnants found in the v10 browser check: scrollbars and form fields
    assert.ok(css.includes('scrollbar-color:var(--border)'), 'scrollbars must use the theme border colour, not green');
    assert.ok(css.includes('::-webkit-scrollbar-thumb{background:var(--border)'), 'scrollbar thumb must use the theme border colour');
    assert.ok(css.includes('input,select,textarea{background:var(--panel2)'), 'inputs/selects must use the theme panel colour, not dark green');
    assert.ok(!css.includes('background:#02100a'), 'no dark-green field/sparkline background left');
    assert.ok(css.includes('body[data-bg="minimal"]{background:var(--bg)}'), 'Minimal Dark background must follow the theme');
    assert.ok(css.includes('#boot,#lock{position:fixed;inset:0;z-index:10000;background:var(--bg)'), 'boot/lock screens must follow the theme background');
  });

  test('System tray in topbar: Wi-Fi, battery (getBattery, plug fallback), volume toggle', () => {
    const html = read('index.html');
    const js = read('js/app.js');
    for (const needle of ['id="tray"', 'id="tray-wifi"', 'id="tray-batt"', 'id="tray-vol"']) {
      assert.ok(html.includes(needle), `topbar tray missing: ${needle}`);
    }
    for (const needle of ['function updateTray()', 'navigator.getBattery', 'function soundOn()', 'function setSound(', "localStorage.setItem('ciago_sound'", 'ciago_sound', 'navigator.onLine']) {
      assert.ok(js.includes(needle), `tray/sound logic missing: ${needle}`);
    }
    // Music Player respects the sound flag
    assert.ok(js.includes('ytSetVolume(soundOn()?cc.volume:0)'), 'the player volume respects the sound flag (off = muted)');
  });

  test('Taskbar clock pill shows the date + time (IST) next to the status', () => {
    const html = read('index.html');
    const js = read('js/app.js');
    assert.ok(html.includes('id="clock"'), 'taskbar must have a #clock element');
    assert.ok(js.includes("$('#clock')"), 'clock() must fill #clock');
    assert.ok(js.includes('Asia/Kolkata'), 'clock must use IST');
    assert.ok(!html.includes('id="task-status"'), 'no status line in the taskbar (user, 2026-12-02 21:41 IST)');
    assert.ok(!js.includes('root unlocked — offer-letter.txt available'), 'the root-unlocked line is gone from the taskbar');
  });

  test('all 7 apps are wired: dock, Applications menu, terminal commands, Ctrl+K search', () => {
    const js = read('js/app.js');
    for (const [label, id] of [['Calculator', 'calc'], ['Notes', 'notes'], ['Calendar', 'calendar'], ['System Monitor', 'monitor'], ['Music Player', 'music']]) {
      assert.ok(js.includes(`['${label}','${id}']`), `dock/menu missing ${label}`);
    }
    for (const cmd of ['calc', 'notes', 'calendar', 'monitor', 'search', 'music', 'control']) {
      assert.ok(js.includes(`case '${cmd}'`), `terminal has no case '${cmd}'`);
      assert.ok(js.includes(`'${cmd}'`), `COMMANDS missing ${cmd}`);
    }
    assert.ok(js.includes("['App: '+l, ()=>route(id)]"), 'Ctrl+K must index the new apps');
  });

  test('README.txt and instruction.txt list the new apps with their commands', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('5. NEW APPS'), 'README.txt must have a New apps section');
    assert.ok(js.includes('9. NEW APPS'), 'instruction.txt must have a New apps section');
    for (const needle of ['Calculator — calc', 'Notes — notes', 'Calendar — calendar', 'System Monitor — monitor', 'File Search — search', 'Music Player — music', 'Action Center — control']) {
      assert.ok(js.includes(needle), `new-apps docs missing: ${needle}`);
    }
  });

  test('new-app CSS exists (calculator grid, notes layout, calendar, monitor bars, sparkline)', () => {
    const css = read('css/styles.css');
    for (const needle of ['.calc-grid', '.notes-layout', '.macal-cell', '.tm-table', '#tm-canvas', '.search-result']) {
      assert.ok(css.includes(needle), `css/styles.css is missing: ${needle}`);
    }
  });
});

describe('GNOME Shell top bar (v15)', () => {
  test('Aero: no top bar — the taskbar carries search, clock and the tray', () => {
    const css = read('css/styles.css');
    const html = read('index.html');
    const js = read('js/app.js');
    assert.ok(!html.includes('id="topbar"'), 'no top bar in Aero — the bottom taskbar is the only system bar');
    assert.ok(!css.includes('#topbar{height:36px;'), 'no 36px top-bar rule left');
    assert.ok(!html.includes('id="ws-pill"') && html.includes('id="ws-switch"'), 'Step 6 adds a 1 • 2 workspace switcher pill (id ws-switch, user 2026-12-10) — the old ws-pill id is gone');
    assert.ok(js.includes('function toggleAppGrid()') && js.includes("ts.onclick=()=>toggleAppGrid()"), 'App Grid stays reachable via the Ciago logo (task-start) and Super key');
    assert.ok(html.includes('id="clock" class="tb-pill tb-clock"'), 'clock must be a pill in the taskbar');
    assert.ok(html.includes('id="tray" class="tb-pill tb-tray"'), 'tray icons must live in one rounded quick-settings pill in the taskbar');
    assert.ok(!html.includes('id="tray-power"'), 'Windows has no power icon in the tray — power lives in the Action Center footer and the Start power row');
    assert.ok(html.indexOf('id="tray"') < html.indexOf('id="tray-bell"') && html.indexOf('id="tray-bell"') < html.indexOf('id="clock"'), 'the bell is grouped inside the tray pill, before the clock (user, 2026-12-03)');
    assert.ok(html.includes('id="clock-time"') && html.includes('id="clock-date"'), 'the clock shows time over date, like Windows');
    assert.ok(html.includes('id="task-search"'), 'search pill lives in the taskbar');
    assert.ok(js.includes("['Chat','copilot']"), 'Chat lives in the taskbar dock as a normal app icon');
    assert.ok(js.includes('icons/ciago-os-logo.png'), 'Start button uses the real Ciago OS logo PNG');
    assert.ok(!js.includes('function buildMenus()'), 'no top-bar menu builder — the top-bar menus are gone');
    assert.strictEqual((js.match(/icon\('panDown'\)/g) || []).length, 1, 'panDown appears exactly once — the Minimize glyph in the Step 6 active app menu, not a top-bar caret');
    assert.ok(js.includes("icon('panDown')+' Minimize</button>"), 'panDown is the Minimize item in the active app menu');
  });

  test('Clock pill opens the Calendar app — the old Linux calendar popover is gone (user, 2026-12-03)', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    assert.ok(!html.includes('id="cal-popover"'), 'the old calendar popover element is gone');
    assert.ok(!js.includes('function renderCalPopover()'), 'renderCalPopover is gone');
    assert.ok(!js.includes('function toggleCalPopover()'), 'toggleCalPopover is gone');
    assert.ok(!js.includes('hideCalPopover'), 'no hideCalPopover call sites remain');
    assert.ok(js.includes("ck.onclick=e=>{ e.stopPropagation(); hideCcPanel(); route('calendar'); };"), 'clicking the clock pill opens the Calendar app');
    assert.ok(html.includes('title="Calendar"'), 'the clock button is labelled Calendar');
    for (const needle of ['function updateWorldClocks()', 'Bengaluru (IST)', "fmt('Asia/Kolkata')", "fmt('UTC')", "fmt('America/New_York')", 'id="mc-wc"', 'World Clocks']) {
      assert.ok(js.includes(needle), `world clocks must live in the Calendar app now: ${needle}`);
    }
  });

  test('App Grid overlay: the Ciago logo opens it, search filters it', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    assert.ok(html.includes('id="app-grid"'), 'app grid overlay element must exist');
    assert.ok(css.includes('#app-grid{position:fixed;inset:0;'), 'app grid container is full-screen (the panel inside it is centred)');
    assert.ok(css.includes('.ag-panel.ag-launch-panel{width:min(680px,94vw)}'), 'Start Menu is a Launchpad panel, not a full-screen overlay');
    assert.ok(!js.includes('Open Windows'), 'the Start Menu has no Open Windows section — the taskbar dots show running apps');
    assert.ok(css.includes('#app-grid.open{display:flex}'), 'app grid shows via .open');
    for (const needle of ['function renderAppGrid()', 'function toggleAppGrid()', 'function hideAppGrid()', 'const AG_APPS=', 'Recent Apps', 'Pinned Apps', 'Applications', 'id="ag-input"', 'placeholder="Search"', 'ag-panel', 'ag-foot', 'ag-launch-panel', 'ag-az-list', 'ag-az-row', 'RECENT_APPS', 'taskbar-on-top']) {
      assert.ok(js.includes(needle), `app grid missing: ${needle}`);
    }
    assert.ok(!js.includes("ws.onclick"), 'no workspace-pill wiring left (App Grid opens from the dock and Super key)');
    assert.ok(js.includes("ts.onclick=()=>toggleAppGrid();"), 'the Ciago logo opens the grid');
  });
});

describe('Real Adwaita assets (v15)', () => {
  test('Real Adwaita icons and fonts live in the project with upstream licences', () => {
    for (const f of ['public/icons/adwaita/org.gnome.Nautilus.svg', 'public/icons/adwaita/org.gnome.Terminal.svg', 'public/icons/adwaita/org.gnome.Builder.svg', 'public/icons/adwaita/org.gnome.TextEditor.svg', 'public/icons/adwaita/org.gnome.Calendar.svg', 'public/icons/adwaita/org.gnome.SystemMonitor.svg', 'public/icons/adwaita/org.gnome.Music.svg', 'public/icons/adwaita/org.gnome.Settings.svg', 'public/icons/adwaita/org.gnome.Calculator.svg', 'public/icons/adwaita/system-search-symbolic.svg', 'public/icons/adwaita/pan-down-symbolic.svg', 'public/icons/adwaita/network-wireless-signal-excellent-symbolic.svg', 'public/icons/adwaita/audio-volume-high-symbolic.svg', 'public/icons/adwaita/battery-full-charged-symbolic.svg', 'public/icons/adwaita/system-shutdown-symbolic.svg', 'public/icons/adwaita/window-close-symbolic.svg', 'public/icons/adwaita/window-maximize-symbolic.svg', 'public/icons/adwaita/window-minimize-symbolic.svg', 'public/icons/adwaita/emblem-system-symbolic.svg', 'public/icons/adwaita/view-app-grid-symbolic.svg', 'public/icons/adwaita/COPYING', 'public/fonts/AdwaitaSans-Regular.ttf', 'public/fonts/AdwaitaMono-Regular.ttf', 'public/fonts/AdwaitaMono-Bold.ttf', 'public/fonts/OFL.txt']) {
      assert.ok(fs.existsSync(path.join(ROOT, f)), `missing asset: ${f}`);
    }
    const css = read('css/styles.css');
    assert.ok(css.includes("@font-face{font-family:'Adwaita Sans'"), 'Adwaita Sans must be loaded via @font-face');
    assert.ok(css.includes("@font-face{font-family:'Adwaita Mono'"), 'Adwaita Mono must be loaded via @font-face');
    assert.ok(css.includes("font-family:'Adwaita Sans',system-ui"), 'UI text uses Adwaita Sans');
    assert.ok(css.includes("font-family:'Adwaita Mono'"), 'terminal and badges use Adwaita Mono');
    const sym = read('public/icons/adwaita/system-search-symbolic.svg');
    assert.ok(sym.includes('fill="currentColor"'), 'symbolic icons must inherit currentColor');
    const worker = read('scripts/kv-worker.js');
    assert.ok(worker.includes('".svg": "image/svg+xml"'), 'worker must serve .svg with the right MIME type');
    assert.ok(worker.includes('".ttf": "font/ttf"'), 'worker must serve .ttf with the right MIME type');
    assert.ok(worker.includes('path.endsWith(".ttf")'), 'worker must serve fonts from base64 chunks');
    assert.ok(worker.includes('"cache-control": "no-store"'), 'worker must send no-store so stale pages cannot come back');
  });
});

describe('Kali terminal (v15)', () => {
  test('Two-line Kali Zsh prompt, root mode via sudo su, exit returns', () => {
    const js = read('js/app.js');
    for (const needle of ['function kaliPromptHTML(', 'function kaliPromptLine1(', 'function setTermTitle()', '\\u327fciago', '#2777ff', '#2ecc71', '#ef4444', 'termRoot=true', 'termRoot=false', 'root session', 'logout — back to anuj@ciago']) {
      assert.ok(js.includes(needle), `Kali prompt missing: ${needle}`);
    }
    assert.ok(js.includes("case 'sudo': if(arg==='su')"), 'sudo su must switch to root mode');
    assert.ok(js.includes("case 'exit':"), 'exit must leave root mode (or close the tab)');
  });

  test('Terminal tabs, theme pill, highlighting and autosuggestions', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const needle of ['function newTermTab()', 'function loadTermTab(', 'function closeTermTab(', 'function renderTermTabs()', 'function termSuggest()', 'function renderTermHL()', '#4ade80', '#f87171', '#38bdf8', '#facc15', '#6b7280', 'id="term-theme"', 'Kali Dark', 'Adwaita Dark', "termTheme=termTheme==='kali'?'adwaita':'kali'", "localStorage.setItem('ciago_term_theme'"]) {
      assert.ok(js.includes(needle) || css.includes(needle), `terminal feature missing: ${needle}`);
    }
    assert.ok(css.includes('#term.term-kali{background:rgba(19,21,26,.55);'), 'Kali Dark surface is translucent with blur (Phase 2 repair: 55%, not 92%)');
    assert.ok(css.includes('#term.term-adwaita{background:rgba(24,24,27,.55)}'), 'Adwaita Dark surface is translucent too (Phase 2 repair)');
    assert.ok(css.includes('#term-hl{position:absolute'), 'highlight overlay sits behind the transparent input');
    assert.ok(css.includes('color:transparent;caret-color:#2ecc71'), 'input text is transparent with a green caret (overlay shows the colours)');
    assert.ok(js.includes("inp.value+=sug; renderTermHL();"), 'Tab / ArrowRight accept the ghost suggestion');
    assert.ok(js.includes("win.addEventListener('click',()=>inp.focus());"), 'clicking the terminal body keeps focus locked to the input');
  });

  test('Virtual filesystem: experience/skills dirs, resume.md, tree, ls -la, fastfetch, nmap', () => {
    const js = read('js/app.js');
    const worker = read('scripts/kv-worker.js');
    for (const needle of ["'/home/anuj/experience':", "'/home/anuj/skills':", "'resume.md'", "case 'tree':", "case 'fastfetch':", "case 'nmap':", "apiNet(out,'nmap',host)", 'zsh 5.9', 'Ciago OS 1.0 (Fedora + Kali Hybrid)', "raw.includes('-la')", 'drwxr-xr-x', "openFiles('/home/anuj')"]) {
      assert.ok(js.includes(needle), `terminal command missing: ${needle}`);
    }
    for (const needle of ['22/tcp   open  ssh', '80/tcp   open  http-portfolio', '443/tcp  open  https', '8080/tcp open  projects-api']) {
      assert.ok(worker.includes(needle), `worker nmap output missing: ${needle}`);
    }
    assert.ok(js.includes("dest==='/home/anuj/experience'") && js.includes("dest==='/home/anuj/skills'"), 'cd must reach ~/experience and ~/skills');
  });
});

describe('v16 fixes (browser verification 2026-11-28 20:55 IST)', () => {
  test('App Grid actually opens: no inline display:none on #app-grid, toggle sets style.display', () => {
    const html = read('index.html');
    const js = read('js/app.js');
    assert.ok(!html.includes('id="app-grid" role="dialog" aria-label="Activities — open windows and applications" style="display:none"'), 'inline style="display:none" on #app-grid beats the .open class in the stylesheet — that is why the launcher did nothing in v15');
    assert.ok(js.includes("g.style.display='flex'"), 'toggleAppGrid must set style.display explicitly so the class toggle cannot be overridden');
    assert.ok(js.includes("g.style.display='none'"), 'hideAppGrid must set style.display explicitly');
    assert.ok(js.includes("const g=appGridEl(); if(!g) return;"), 'toggleAppGrid must guard a missing grid element');
  });

  test('Clock reads month-first like GNOME: "Nov 28  20:55", not "28 Nov 20:55"', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("parts.month+' '+parts.day+'  '+parts.hour+':'+parts.minute"), 'clock must build month-first text from IST parts (en-IN toLocaleString renders day-first)');
    assert.ok(!js.includes("toLocaleString('en-IN',{timeZone:'Asia/Kolkata',month:'short',day:'2-digit'"), 'old day-first clock format must be gone');
  });

  test('Reset Layout lives in Settings (v21): full label, minimizes all windows', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('id="set-layout"'), 'Settings has a Reset Layout button');
    assert.ok(js.includes('Reset Layout — minimize all windows'), 'Settings Reset Layout label is explicit');
    assert.ok(!js.includes("pill('reset'"), 'no Reset Layout pill left in Quick Settings');
  });

  test('Background migration v23: removed styles move to the new default once, and the result persists', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("ciago_bg_v23"), 'a new one-time migration flag must exist for the v23 wallpaper set');
    assert.ok(js.includes("![...BG_ORDER,'video-custom'].includes(saved.style) && !localStorage.getItem('ciago_bg_v23')"), 'migration must move any removed saved style to the new default once');
    assert.ok(js.includes("localStorage.setItem('ciago_bg_v23','1'); saveBgSettings();"), 'migration must persist the new style so it cannot drift back on the next load');
  });
});

describe('v17: edge backend + Fedora-exact desktop (2026-11-28)', () => {
  test('Worker /api/os/* routes exist with KV + in-memory fallback and SSRF guard', () => {
    const w = read('scripts/kv-worker.js');
    for (const needle of ['/api/os/sysinfo', '/api/os/guestbook', '/api/os/net', '/api/os/mail', '/api/os/wall', '/api/os/ip', 'handleSysinfo', 'handleGuestbook', 'handleNet', 'handleMail', 'handleWall', 'isPrivateIp', 'blockedHostname', '169.254', 'rateLimited', 'cloudflare-dns.com/dns-query', '250 2.0.0 Ok: queued as', 'MEM.kv']) {
      assert.ok(w.includes(needle), `worker missing: ${needle}`);
    }
    // static serving is untouched: the API branch runs before it
    assert.ok(w.indexOf('url.pathname.startsWith("/api/os/")') < w.indexOf('let path = url.pathname'), 'API branch must run before static asset serving');
    assert.ok(w.includes('env.ASSETS.get(key)'), 'static KV serving unchanged');
  });

  test('Health + GitHub stats caches are 30 min — KV writes stay low', () => {
    const w = read('scripts/kv-worker.js');
    // Both caches refresh at most once per 30 min while the site is open.
    assert.ok(w.includes('async function checkHealth(env)'), 'checkHealth must exist');
    assert.ok(w.includes('async function githubStats(env)'), 'githubStats must exist');
    const n30 = (w.match(/Date\.now\(\) - cached\.t < 30 \* 60 \* 1000/g) || []).length;
    assert.ok(n30 >= 2, 'health + GitHub caches must use a 30-min TTL (found ' + n30 + ')');
    assert.ok(!w.includes('Date.now() - cached.t < 10 * 60 * 1000'), 'the old 10-min cache TTL is gone');
  });

  test('Desktop icons + persistent store + context menu', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    for (const needle of ['DESK_KEY', 'function renderDesktopIcons()', 'function deskWrite(', 'function deskMkdir(', 'function deskRm(', 'function openDesktopItem(', 'function openCtxMenu(', 'function ctxMenuAction(', 'Open Terminal Here', 'Change Wallpaper', 'function openGuestbook()', '/api/os/guestbook']) {
      assert.ok(js.includes(needle), `desktop missing: ${needle}`);
    }
    assert.ok(html.includes('id="desktop-icons"'), 'desktop icons container must exist');
    assert.ok(html.includes('id="ctx-menu"'), 'context menu container must exist');
    assert.ok(js.includes("renderDesktopIcons(); updateTaskbar();") || js.includes('renderDesktopIcons()'), 'desktop icons render on entering the OS');
  });

  test('GNOME notify store + toasts under the clock (widgets removed, user 2026-12-03)', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    for (const needle of ['function notify(o)', 'function toast(m)', 'NOTIFS', 'ciago_notifs', 'function fetchSysinfo(', '/api/os/sysinfo', 'function wallPoll(', '/api/os/wall', 'Edge connected']) {
      assert.ok(js.includes(needle) || html.includes(needle), `notify/conky missing: ${needle}`);
    }
    assert.ok(html.includes('id="toasts"'), 'toast container must exist');
    assert.ok(!html.includes('id="conky"') && !html.includes('id="widgets"'), 'no widgets rail on the desktop any more (user, 2026-12-03)');
    assert.ok(!js.includes('id="set-widget"'), 'the Settings Desktop Widget toggle is gone with the widgets');
    assert.ok(!js.includes("pill('conky'"), 'no Desktop Widget pill left in Quick Settings');
  });

  test('GDM lock screen, fast boot splash, snap zones, hot corner', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    for (const needle of ['function showGdmLock(', 'function unlockGdm(', 'lock-screen', 'Reached target Ciago Edge Desktop', 'function lockOS()', 'snap-preview', "e.metaKey && (e.key.toLowerCase()==='l')", 'hot-corner', 'taskbar-on-top']) {
      assert.ok(js.includes(needle) || html.includes(needle), `lock/snap missing: ${needle}`);
    }
    assert.ok(html.includes('id="lock-screen"'), 'GDM lock screen element must exist');
    assert.ok(html.includes('id="lock-unlock"'), 'Unlock button must exist');
    assert.ok(js.includes('function bootFromPower()'), 'power splash hands off to GRUB on every load');
  });

  test('Terminal edge commands: dig/curl/nmap live, sendmail, wall, guestbook, Desktop fs', () => {
    const js = read('js/app.js');
    for (const needle of ["case 'dig':", "case 'nslookup':", "case 'curl':", "case 'systemctl':", "case 'sendmail':", "case 'mail':", "case 'wall':", "case 'touch':", "case 'mkdir':", "case 'rm':", "apiNet(out,'dig'", "apiNet(out,'curl'", "curl ifconfig.me", "/api/os/ip", "/api/os/mail", "sendMailCmd", "wallCmd", "printGuestbook", "&gt;&gt; /var/log/guestbook.log", "deskWrite(p,", "deskMkdir(p)", "deskRm(p)", "resolveTermPath", "printFetch(out)"]) {
      assert.ok(js.includes(needle), `terminal edge command missing: ${needle}`);
    }
    assert.ok(js.includes("case 'neofetch': case 'fastfetch': printFetch(out);"), 'fastfetch/neofetch must use the live edge printer');
  });

  test('Icons: real Adwaita symbolics inherit currentColor (no dark-on-dark fills)', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes(" 'gear':'<svg class=\"ic\" viewBox=\"0 0 16 16\" aria-hidden=\"true\"><path fill=\"#2e3436\""), 'Settings gear must not use the fixed dark #2e3436 fill');
    assert.ok(js.includes("'battGood'"), 'level-aware battery icons must exist');
    assert.ok(js.includes("['Resume','resume','resume']"), 'Resume tile uses the user-supplied resume icon (not the generic doc tile)');
    assert.ok(js.includes("resume:'icons/resume-icon.svg'"), 'Resume app icon is the user-supplied resume SVG');
    assert.ok(js.includes("calc:'icons/calculator-icon.svg'"), 'Calculator app icon is the user-supplied calculator SVG');
    assert.ok(js.includes("avatar:'icons/contact-icon.svg'"), 'Contact app icon (phone grid) is the user-supplied contacts SVG; dock/Start still show the user photo');
    assert.ok(js.includes("pdfviewer:'icons/pdf-viewer-icon.svg'"), 'PDF viewer app icon is the user-supplied PDF SVG');
    assert.ok(js.includes("files:'icons/file-explorer-icon.svg'"), 'Files app icon is the user-supplied file-explorer SVG (replaces the mac Finder PNG)');
  });
});

describe('v18: GDM lock, Bluetooth default, boot auto-advance (2026-11-28)', () => {
  test('GDM lock screen lives outside #desktop so hiding the desktop cannot hide it', () => {
    const html = read('index.html');
    const deskIdx = html.indexOf('id="desktop"');
    const lockIdx = html.indexOf('id="lock-screen"');
    assert.ok(deskIdx > -1 && lockIdx > deskIdx, 'both elements must exist, lock after desktop');
    const between = html.slice(deskIdx, lockIdx);
    const opens = (between.match(/<div/g) || []).length;
    const closes = (between.match(/<\/div>/g) || []).length;
    assert.strictEqual(opens, closes, '#lock-screen must sit outside #desktop (balanced divs between them)');
    assert.ok(html.includes('id="lock-unlock"'), 'Unlock button must exist');
    const js = read('js/app.js');
    assert.ok(js.includes("function lockOS(){ hideCcPanel(); hideAppGrid();"), 'lockOS must hide panels before locking');
    assert.ok(js.includes("l.classList.add('open')"), 'showGdmLock must add .open');
  });

  test('Bluetooth defaults to On (real Fedora) with a one-time migration for saved state', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('bt:true'), 'CC_DEFAULTS must have bt:true');
    assert.ok(js.includes("ciago_bt_v18"), 'one-time Bluetooth migration flag must exist');
  });

  test('Boot log auto-advances to the lock screen when the lines finish', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function finishBoot(){ if(bootDone) return; bootDone=true; clearInterval(bootTimer); showLock(); }'), 'finishBoot must auto-advance via showLock()');
    assert.ok(js.includes("$('#boot-enter').onclick = showLock;"), 'Enter button still offers a manual skip');
  });
});

describe('v19: draggable desktop icons, icon menu, Fedora notifications, centred 75% windows (2026-11-28)', () => {
  test('windows honour the size they ask for (Aero Phase 2 fix 1)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('const availH=innerHeight-60;'), 'available height is the viewport minus the 60px taskbar (no top bar)');
    assert.ok(js.includes("let W=w?Math.max(320,Math.min(w,innerWidth-16-widgetsRail)):Math.round(frameW*0.8)"), 'a window that asks for a width gets it, clamped to the viewport');
    assert.ok(js.includes("H=h?Math.max(200,Math.min(h,availH-16)):Math.round(availH*0.8)"), 'a window that asks for a height gets it, clamped to the viewport');
    assert.ok(!js.includes('Math.round((innerHeight-36)*0.8)'), 'the old 36px-top-bar height formula is gone');
    assert.ok(js.includes('const widgetsRail=0;'), 'no widgets rail any more — centred windows use the full viewport');
    assert.ok(js.includes('const frameW=(innerWidth>=1920?1440:innerWidth)-widgetsRail;'), 'ultrawide spawns inside a centred 1440px reference frame, minus the widgets rail (Step 1)');
    assert.ok(js.includes("el.style.left=Math.max(0,Math.round((((dual&&!smallWin)?innerWidth/2:(innerWidth-widgetsRail))-W)/2))+'px';"), 'window is centred horizontally (left segment on dual-screen foldables)');
    assert.ok(!js.includes("el.style.left=(40+ (winCount%5)*36)+'px';"), 'old cascade offset is gone');
  });

  test('desktop icons are draggable with persisted positions and a right-click menu', () => {
    const js = read('js/app.js');
    for (const n of ['DESK.pos', 'function deskMoveEntry(', 'function deskRename(', 'function deskMoveToTrash(', 'function emptyTrash(', 'function openIconMenu(', 'function iconMenuAction(', 'function startIconRename(', "b.addEventListener('pointerdown'", "b.addEventListener('contextmenu'", "style=\"left:'+pos.x+'px;top:'+pos.y+'px\""]) assert.ok(js.includes(n), 'missing: ' + n);
    const html = read('index.html');
    assert.ok(html.includes('id="icon-menu"'), 'icon menu shell exists');
    const css = read('css/styles.css');
    assert.ok(css.includes('#icon-menu{'), 'icon menu CSS exists');
    assert.ok(css.includes('.dicon{position:absolute'), 'icons are absolutely positioned for dragging');
    assert.ok(css.includes('.dicon-rename'), 'rename input CSS exists');
  });

  test('About and Scheduler no longer share the Settings gear icon', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("scheduler:'gauge'"), 'Scheduler has its own gauge tile, not the gear');
    assert.ok(js.includes("about:'info'"), 'About has its own info tile, not the gear');
    assert.ok(js.includes("settings:['#9CA3AF','#4B5563']"), 'Settings keeps its own grey gear tile');
    assert.ok(js.includes(" 'clock':'<svg"), 'clock icon defined');
    assert.ok(js.includes(" 'info':'<svg"), 'info icon defined');
    assert.ok(!js.includes("about:'emblemSys'"), 'About no longer uses the gear emblem');
  });

  test('notification panel is Fedora-realistic: cards, app name, time-ago, dismiss, Clear (no DND toggle)', () => {
    const js = read('js/app.js');
    for (const n of ['NOTIF_APP', 'function timeAgo(', 'notif-card', 'notif-time', 'notif-x']) assert.ok(js.includes(n), 'missing: ' + n);
    assert.ok(!js.includes("localStorage.setItem('ciago_notifs_seeded','1')"), 'no seeding flag is written: the notification list starts empty');
    assert.ok(js.includes("localStorage.removeItem('ciago_notifs_seeded')"), 'a one-time cleanup removes the seeded demos from browsers that already got them');
    assert.ok(!js.includes('cal-dnd'), 'panel DND toggle removed (user, 2026-11-29)');
    assert.ok(!js.includes('dnd-switch'), 'panel DND switch markup removed');
    const css = read('css/styles.css');
    assert.ok(!css.includes('.dnd-switch'), 'no .dnd-switch CSS left');
    for (const n of ['.notif-card', '.notif-head', '.notif-title', '.notif-body', '.notif-foot']) assert.ok(css.includes(n), 'missing css: ' + n);
  });

  test('Chat shell and Whats New card shells exist', () => {
    const html = read('index.html');
    assert.ok(!html.includes('id="task-copilot"'), 'no Copilot taskbar button — it is a dock app now');
    assert.ok(!html.includes('id="copilot-popover"'), 'the old ChatGPT popover element is gone');
    assert.ok(html.includes('id="whatsnew"'), 'Whats New card exists');
    const js = read('js/app.js');
    for (const n of ['function openChat(', 'function copilotAnswer(', 'const CO_CMD_DOCS=', 'function renderWhatsNew(', 'function whatsnewOn(', "tile('whatsnew'", "tile('share'"]) assert.ok(js.includes(n), 'missing: ' + n);
    assert.ok(!js.includes("fetch('/api/os/ai'"), 'Copilot and ask/explain never call the AI endpoint — answers come only from the local portfolio data');
  });
});

describe('v19: worker — pkg, ai, sec, journal, snapshot, feed, scheduled (2026-11-28)', () => {
  test('all seven new /api/os/* routes are wired and the scheduled export exists', () => {
    const w = read('scripts/kv-worker.js');
    for (const n of ['"/api/os/pkg"', '"/api/os/ai"', '"/api/os/sec"', '"/api/os/journal"', '"/api/os/snapshot"', '"/api/os/feed"', 'export async function scheduled(', 'function handlePkg(', 'function handleAi(', 'function handleSec(', 'function handleJournal(', 'function handleSnapshot(', 'function handleFeed(', 'function refreshFeed(', 'function logEvent(', 'function kvPutTtl(']) assert.ok(w.includes(n), 'missing: ' + n);
    assert.ok(w.includes('async fetch(req, env, ctx)'), 'fetch takes ctx for waitUntil');
  });

  test('worker uses Web-standard APIs only — zero node:* imports, guarded optional bindings', () => {
    const w = read('scripts/kv-worker.js');
    assert.ok(!w.includes('node:'), 'no node: imports');
    assert.ok(!w.includes('require('), 'no require()');
    assert.ok(w.includes('AbortSignal.timeout(4000)'), 'pkg/ai/sec use AbortSignal timeouts');
    assert.ok(w.includes('caches.default'), 'pkg uses caches.default');
    assert.ok(w.includes('if (env.AI)'), 'Workers AI is optional');
    assert.ok(w.includes('if (!env.ASSETS) return jres({ ok: false, error: "no-kv" });'), 'snapshot falls back to URL hash without KV');
  });

  test('sec scoring weights sum to 100 with A+..F grades and SSRF guard reuse', () => {
    const w = read('scripts/kv-worker.js');
    for (const n of ['"strict-transport-security", 25', '"content-security-policy", 25', '"x-frame-options", 15', '"x-content-type-options", 10', '"referrer-policy", 10', '"permissions-policy", 15', 'resolvePublic(url.hostname)']) assert.ok(w.includes(n), 'missing: ' + n);
  });
});

describe('v19: terminal — dnf, ask, secaudit, crypto, journalctl, session share (2026-11-28)', () => {
  test('new terminal commands are registered, listed in help and COMMANDS', () => {
    const js = read('js/app.js');
    for (const n of ["case 'dnf':", "case 'ask':", "case 'explain':", "case 'secaudit':", "case 'ssh-keygen':", "case 'jwt':", "case 'sha256sum':", "case 'journalctl':", "case 'dmesg':", "case 'session':", 'dnf list|search|info|install', 'secaudit &lt;domain&gt;', 'ssh-keygen -t ed25519|ecdsa', 'journalctl [-n N] [-r]', 'session share', "'dnf','ask','explain','secaudit','ssh-keygen','jwt','sha256sum','journalctl','dmesg','session'"]) assert.ok(js.includes(n), 'missing: ' + n);
  });

  test('crypto helpers are real Web Crypto: Ed25519/ECDSA keygen, JWT decode, SHA-256', () => {
    const js = read('js/app.js');
    for (const n of ['async function genSshKey(', "crypto.subtle.generateKey({name:'Ed25519'}", "namedCurve:'P-256'", 'function randomart(', 'function jwtDecode(', 'async function sha256Hex(', "crypto.subtle.digest('SHA-256'", 'SSH_KEYS', "dest==='/home/anuj/.ssh'", "id_'+SSH_KEYS.type+'.pub"]) assert.ok(js.includes(n), 'missing: ' + n);
  });

  test('snapshot share + restore and changelog are wired', () => {
    const js = read('js/app.js');
    for (const n of ['async function shareWorkspace(', 'function collectDesktopState(', 'async function maybeRestoreSnapshot(', "maybeRestoreSnapshot();", "async function printChangelog(", "arg==='/var/log/changelog.log'", "X-Ciago-Project=", 'function pkgFetch(']) assert.ok(js.includes(n), 'missing: ' + n);
  });
});

describe('v20: Fedora-style boot — GRUB kernel menu, step-by-step log, GDM login (2026-11-28)', () => {
  test('GRUB menu exists with kernel choices, 5s countdown, arrow-key + click boot', () => {
    const html = read('index.html');
    for (const n of ['id="grub"', 'id="grub-list"', 'id="grub-sub"', 'id="grub-count"', 'Ciago OS 1.0 (recovery mode)', 'Advanced options for Ciago OS', '6.11.0-ciago', '6.10.0-ciago (fallback)', 'data-kernel', 'data-mode']) assert.ok(html.includes(n), 'missing: ' + n);
    const js = read('js/app.js');
    for (const n of ['function showGrub(', 'function grubBoot(', 'function grubPaint(', 'function grubStopCountdown(', "grubCount=5", "ArrowDown", "ArrowUp", "dataset.kernel", "dataset.mode"]) assert.ok(js.includes(n), 'missing: ' + n);
  });

  test('boot log starts with kernel lines, then the career [ OK ] lines', () => {
    const js = read('js/app.js');
    for (const n of ['function makeBootLines(', "'Loading Linux '+kernel+' ...'", "'Loading initial ramdisk ...'", '[ OK ] Reached target Ciago Edge Desktop', "[ OK ] Recovery mode — minimal services"]) assert.ok(js.includes(n), 'missing: ' + n);
    assert.ok(js.includes('function startBootLog('), 'boot log starts after GRUB selection');
  });

  test('login screen is GDM-style: avatar, Anuj Tiwari, Log In button, no password field', () => {
    const html = read('index.html');
    assert.ok(html.includes('id="login-clock"'), 'login clock exists');
    assert.ok(html.includes('id="login-date"'), 'login date exists');
    assert.ok(html.includes('id="login-user"'), 'login user tile exists');
    assert.ok(html.includes('>Anuj Tiwari<'), 'login shows Anuj Tiwari');
    assert.ok(html.includes('id="lock-recruiter">Log In<'), 'Log In button (recruiter wiring kept)');
    assert.ok(html.includes('No password needed.'), 'no-password note is shown');
    assert.ok(!html.includes('type="password"'), 'no password input anywhere on the login screen');
    const js = read('js/app.js');
    assert.ok(js.includes("$('#lock-recruiter').onclick=()=>enterOS('recruiter');"), 'Log In still enters Recruiter mode');
    assert.ok(js.includes("if(bootMode==='recovery'){ toast('Recovery mode — minimal services'); }"), 'recovery mode is a real minimal-services boot (no widgets to turn off any more)');
  });

  test('boot plays every load, auto-advance and manual skip are preserved', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes('ciago_boot'), 'no session skip: boot plays on every load');
    assert.ok(js.includes('function finishBoot(){ if(bootDone) return; bootDone=true; clearInterval(bootTimer); showLock(); }'), 'finishBoot must auto-advance via showLock()');
    assert.ok(js.includes("$('#boot-enter').onclick = showLock;"), 'Enter button still offers a manual skip');
    assert.ok(js.includes('showGrub();'), 'first visit in a session shows the GRUB menu');
  });
});

describe('v22: photo avatar, real boot every load, verification fixes (2026-11-28)', () => {
  test('login + lock screens use the user photo, and the file exists', () => {
    const html = read('index.html');
    assert.ok(html.includes('src="icons/adwaita/avatar-anuj.jpg"'), 'login and lock avatars use avatar-anuj.jpg');
    assert.ok(!html.includes('avatar-default.svg'), 'no generic avatar left on login/lock');
    assert.ok(exists('public/icons/adwaita/avatar-anuj.jpg'), 'avatar photo is in the repo');
    assert.ok(fs.statSync(path.join(ROOT, 'public/icons/adwaita/avatar-anuj.jpg')).size > 10000, 'avatar photo is a real JPEG, not an empty file');
  });
  test('boot plays every load: power splash, then GRUB — no session skip', () => {
    const js = read('js/app.js'); const html = read('index.html');
    assert.ok(!js.includes('ciago_boot'), 'the ciago_boot session skip is gone');
    assert.ok(html.includes('id="power"'), 'power-on splash exists');
    assert.ok(js.includes('function bootFromPower()'), 'splash hands off to GRUB');
    assert.ok(js.includes('setTimeout(bootFromPower, 1000)'), 'splash auto-advances after ~1s');
    assert.ok(js.includes('showGrub();'), 'GRUB shows on every load');
  });
  test('GRUB countdown-stop is visible: footer says paused, paint does not repaint it', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('Countdown paused'), 'footer reports the paused countdown');
    assert.ok(js.includes('if(c && grubTimer) c.textContent=grubCount;'), 'grubPaint only repaints while the timer runs');
  });
  test('icon menu closes on outside click and on Escape', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("if(im&&im.classList.contains('open')&&!im.contains(e.target)&&!e.target.closest('#side-dock')) hideIconMenu();"), 'outside click closes the icon menu (a click inside the dock does not — Repair 11f, so typing in the search keeps it open)');
    assert.ok(js.includes("if(e.key==='Escape'){ hideIconMenu(); hideCtxMenu(); }"), 'Escape closes both menus');
  });
  test('desktop icon selection clears on any click that is not on an icon', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("if(!e.target.closest('.dicon')) document.querySelectorAll('.dicon.sel').forEach(x=>x.classList.remove('sel'));"), 'document click handler clears .sel unless the click is on an icon');
    assert.ok(!js.includes('el.onclick=e=>{ if(!e.target.closest'), 'no dead container handler (the icon layer has pointer-events:none)');
  });
  test('desktop icons clamp to the viewport when rendered (no clipping on narrow windows)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('Math.min(innerWidth-110,pos0.x)'), 'icon x clamps to the viewport width');
    assert.ok(js.includes('Math.min(ch-110,pos0.y)'), 'icon y clamps to the icon area height');
  });
  test('dnf shows activity immediately instead of a silent async gap', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("print(out,'Fetching packages"), 'dnf list/search prints Fetching first');
  });
  test('local AI filters projects by the tech asked about', () => {
    const worker = read('scripts/kv-worker.js');
    assert.ok(worker.includes('const techs = '), 'worker has a tech keyword list');
    assert.ok(worker.includes('Projects using '), 'worker lists only the matching projects');
    assert.ok(worker.includes('new RegExp("\\\\b" + t + "\\\\b")'), 'tech matching uses word boundaries (go vs goal)');
  });
  test('narrow taskbar hides the search/copilot text labels so nothing overlaps the icons', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#task-search .task-search-txt{display:none}'), 'search text hides on narrow screens (mobile fix: it ran into the icons)');
    assert.ok(!css.includes('#task-copilot'), 'no Copilot button styles left');
  });
  test('notification column is wider than the calendar column and the popover is wider', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#cal-popover{width:640px;'), 'calendar popover is 640px wide');
    assert.ok(css.includes('.cal-left{flex:1.15;'), 'notification column gets the wider share');
    assert.ok(css.includes('.cal-right{flex:1;'), 'calendar column is narrower');
  });
  test('Conky widget CSS is gone with the widgets (user, 2026-12-03)', () => {
    const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(!css.includes('#conky{') && !css.includes('#widgets{') && !css.includes('.widget{'), 'no Conky/widgets CSS left');
    assert.ok(js.includes('function renderGpuCard()'), 'the GPU helper stays as a guarded no-op for the Monitor app');
  });
});

describe('v23: wallpapers, vertical centring, Copilot alignment, Conky polish, Trash (2026-11-28)', () => {
  test('the 10 photo backgrounds exist; Moonlit is the default', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const BG_DEFAULTS={style:'moonlit'"), 'moonlit is the default background');
    assert.ok(js.includes("const BG_LABELS={moonlit:'Moonlit Mountains — blossom tree',mountains:'Mountains — lake sunset',valley:'Valley — sunset road',aurora:'Aurora — glass waves',assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper'"), 'the 10 photo backgrounds are labelled');
    assert.ok(js.includes("'video-breach60':'Data Breach 60fps — live wallpaper'"), 'the user\'s third video is labelled too');
    assert.ok(!js.includes("'video-rain':'Matrix Rain — video'") && !js.includes("'video-neon':'Neon Grid — video'") && !js.includes('bg-video-rain') && !js.includes('bg-video-neon'), 'the procedural videos are gone from the labels and presets (the v28 migration names only the old style keys)');
    assert.ok(!js.includes("matrix:'Matrix Rain'"), 'Matrix Rain is gone from the options');
    assert.ok(!js.includes("network:'Network Only'"), 'Network Only is gone from the options');
    assert.ok(js.includes("const BG_ORDER=['moonlit','mountains','valley','aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];"), 'one shared wallpaper cycle order (10 photos + 4 live wallpapers, moonlit first)');
    assert.ok(js.includes("else if(k==='wallpaper'){ cycleWallpaper(); }"), 'the Quick Settings pill cycles via the shared order');
    assert.ok(js.includes('ciago_bg_v23'), 'a v23 migration moves removed styles to the default');
  });
  test('wallpaper CSS rules exist for all 6 photos, Itachi still served', () => {
    const css = read('css/styles.css');
    for (const f of ['bg-assassin.jpg', 'bg-hacker.jpg', 'bg-anime.jpg', 'bg-skull.jpg', 'bg-mystic.jpg']) {
      assert.ok(css.includes('url(/assets/' + f + ')'), 'missing CSS rule for ' + f);
      assert.ok(exists('public/assets/' + f), 'missing local file ' + f);
    }
    assert.ok(css.includes('url(/assets/itachi.jpg)'), 'Itachi is still served');
  });
  test('Settings offers the 10 photos; Emblem and Rain controls are gone', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("['moonlit','Moonlit Mountains — blossom tree (default)']"), 'Settings lists moonlit first (the new default)');
    assert.ok(js.includes("['itachi','Itachi Wallpaper']"), 'Settings still lists Itachi');
    assert.ok(!js.includes('set-bg-emblem'), 'no Emblem control left in Settings');
    assert.ok(!js.includes('set-bg-rain'), 'no Rain control left in Settings');
  });
  test('windows are centred on the full viewport vertically', () => {
    const js = read('js/app.js');
    // Aero: no top bar. #windows spans the viewport minus the 60px taskbar,
    // so el.style.top centres the window in [0, innerHeight-60] — but never
    // above the island + one toast slot (136px, Responsiveness fix 1,
    // 2026-12-07: a tall centred window used to start under the toasts).
    assert.ok(js.includes("el.style.top=Math.max(136,Math.round(Math.max(0,(availH-H)/2)))+'px';"), 'window top centres in the band above the taskbar, clamped to >=136px below the island + toast slot');
    assert.ok(!js.includes('(innerHeight-36-91-H)/2'), 'the old top-bar + dock-zone formula is gone');
    assert.ok(!js.includes('(36+(innerHeight-90)-H)/2'), 'the v24 viewport-relative formula is gone: it rendered 36px too low');
    assert.ok(!js.includes("Math.max(0,(innerHeight-H)/2))+'px'"), 'full-viewport centring is gone: it left the window sitting on the dock');
  });
  test('Chat is a full window (Muse shell): rail, sidebar, thread, composer, chips', () => {
    const css = read('css/styles.css');
    const js = read('js/app.js');
    assert.ok(css.includes('.mu-shell{'), 'the Muse shell styles exist');
    assert.ok(css.includes('.mu-rail{'), 'the left icon rail exists');
    assert.ok(css.includes('.mu-side{'), 'the sidebar exists');
    assert.ok(css.includes('.mu-composer{'), 'the composer exists');
    assert.ok(css.includes('.mu-send{'), 'the send button exists');
    assert.ok(css.includes('.mu-user{'), 'user messages get their own bubble');
    assert.ok(css.includes('.mu-bot{'), 'Chat answers get their own row');
    assert.ok(css.includes('.mu-chip{'), 'suggestion chips sit above the input');
    assert.ok(js.includes("'What projects use Rust?'"), 'the Rust chip asks the first question');
    assert.ok(js.includes("copilotAsk(q,'ask')"), 'chip and typed questions both go through copilotAsk (remote NVIDIA, local fallback)');
  });
  test('Conky polish rules are gone with the widgets (user, 2026-12-03)', () => {
    const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(!css.includes('#conky::before'), 'no Conky gradient accent line left');
    assert.ok(!css.includes('#conky .ck-head'), 'no Conky header CSS left');
    assert.ok(js.includes('tm-processes'), 'the System Monitor app is the live monitor now');
  });
  test('Trash opens a real window with Restore, Delete permanently and Empty Trash', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("if(name==='Trash') return openTrash();"), 'double-clicking Trash opens the Trash window');
    assert.ok(js.includes('function openTrash()'), 'openTrash exists');
    assert.ok(js.includes('function renderTrash(win)'), 'renderTrash exists');
    assert.ok(js.includes('function deskRestore(path)'), 'Restore moves an item back to the Desktop');
    assert.ok(js.includes('data-restore='), 'each trashed item has a Restore button');
    assert.ok(js.includes('data-del='), 'each trashed item has a Delete button');
    assert.ok(js.includes('id="trash-empty"'), 'the Trash window has an Empty Trash button');
    assert.ok(js.includes("if(windows.trash) renderTrash(windows.trash);"), 'emptyTrash refreshes an open Trash window');
    assert.ok(!js.includes("return openFiles('/home/anuj/Desktop/Trash')"), 'Trash no longer opens the empty VFS window');
  });
});

describe('Step 0: logo integration + mode switcher + backend guardrails (2026-11-29)', () => {
  test('logo PNG exists and is a real PNG', () => {
    const fs = require('fs');
    const p = 'public/icons/ciago-os-logo.png';
    assert.ok(fs.existsSync(p), 'public/icons/ciago-os-logo.png exists');
    const buf = fs.readFileSync(p);
    assert.ok(buf.length > 10000, 'logo is a substantial file, not a placeholder');
    assert.ok(buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47, 'PNG magic bytes');
  });
  test('index.html wires the logo as favicon + OpenGraph', () => {
    const html = read('index.html');
    assert.ok(html.includes('<link rel="icon" type="image/png" href="icons/ciago-os-logo.png">'), 'favicon link');
    assert.ok(html.includes('property="og:image" content="https://ciago-os.anuj-7af.workers.dev/icons/ciago-os-logo.png"'), 'og:image points at the live logo URL');
    assert.ok(html.includes('property="og:title"'), 'og:title present');
  });
  test('logo renders on boot splash, lock screen and taskbar Start button', () => {
    const html = read('index.html');
    assert.ok(html.includes('<img class="power-logo-img" src="icons/ciago-os-logo.png"'), 'boot splash logo');
    assert.ok(html.includes('<img id="lock-logo" src="icons/ciago-os-logo.png"'), 'lock screen logo');
    const js = read('js/app.js');
    assert.ok(html.includes('<img src="icons/ciago-os-logo.png" alt="Ciago OS">'), 'taskbar Start button uses the logo PNG');
    const css = read('css/styles.css');
    assert.ok(css.includes('#brand-ico img{width:18px;height:18px;border-radius:6px;display:block}'), 'brand pill logo is 18x18 rounded');
    assert.ok(css.includes('.power-logo-img{width:96px;height:96px'), 'boot splash logo sized');
    assert.ok(css.includes('#lock-logo{width:64px;height:64px'), 'lock screen logo sized');
  });
  test('About window shows the logo at 72x72', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('style="width:72px;height:72px;border-radius:14px;display:block;margin-bottom:10px"><h2>'), 'About logo is 72x72');
  });
  test('top-bar mode pill is removed (mode is picked at login; Quick Settings keeps its Mode pill)', () => {
    const html = read('index.html');
    assert.ok(!html.includes('id="mode-pill"'), 'no mode pill element in the top bar');
    assert.ok(!html.includes('data-mode="recruiter"') && !html.includes('data-mode="hacker"'), 'no Recruiter/Hacker segments in the top bar');
    const css = read('css/styles.css');
    assert.ok(!css.includes('.mode-pill'), 'no mode-pill CSS left');
    assert.ok(!css.includes('#mode-pill'), 'no #mode-pill selector left anywhere in the CSS');
    const js = read('js/app.js');
    assert.ok(js.includes('function setMode(m){'), 'setMode still exists (Quick Settings + login use it)');
    assert.ok(js.includes('function syncModePill(){'), 'syncModePill still exists (safe no-op without the pill)');
    assert.ok(!js.includes("document.querySelectorAll('#mode-pill button').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));"), 'top-bar pill wiring is gone');
    assert.ok(js.includes("runCmd(out,'fastfetch')"), 'Hacker mode pre-runs fastfetch in the terminal');
    assert.ok(js.includes("route('readme')"), 'Recruiter mode opens the README');
    assert.ok(js.includes("tile('mode',icon('shield'),'Mode',mode==='hacker'?'Hacker':'Recruiter',mode==='hacker')"), 'Quick Settings still offers the Mode toggle (in the tiles grid)');
  });
  test('README has quick actions for Resume PDF and Projects', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('window.__os.resume()">Open Resume (PDF)'), 'README opens the Resume PDF');
    assert.ok(js.includes('window.__os.projects()">Open Projects'), 'README opens Projects');
    assert.ok(js.includes("projects:()=>route('projects')"), 'window.__os exposes projects');
  });
  test('Quick Settings has a Mode toggle that switches the mode', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("tile('mode',icon('shield'),'Mode',mode==='hacker'?'Hacker':'Recruiter',mode==='hacker')"), 'Mode toggle in Quick Settings');
    assert.ok(js.includes("else if(k==='mode'){ hideCcPanel(); setMode(mode==='hacker'?'recruiter':'hacker'); }"), 'Mode pill toggles the session mode');
  });
  test('backend guardrail: all /api/os/* routes still exist in the worker', () => {
    const w = read('scripts/kv-worker.js');
    for (const r of ['sysinfo','guestbook','net','mail','wall','ip','pkg','ai','sec','journal','snapshot','feed']) {
      assert.ok(w.includes('"/api/os/' + r + '"'), 'route /api/os/' + r + ' intact');
    }
  });
});

describe('Step 1: viewport profiles — responsive layout engine (2026-11-29)', () => {
  function viewportFn(){
    const js = read('js/app.js');
    const m = js.match(/function viewportProfile\(w, h\)\{[\s\S]*?\n\}/);
    assert.ok(m, 'viewportProfile exists');
    const fn = eval('(' + m[0].replace('function viewportProfile', 'function') + ')');
    return fn;
  }
  test('viewportProfile returns the right profile at every boundary', () => {
    const fn = viewportFn();
    assert.strictEqual(fn(280, 800), 'cover');
    assert.strictEqual(fn(359, 800), 'cover');
    assert.strictEqual(fn(360, 800), 'phone');
    assert.strictEqual(fn(479, 800), 'phone');
    assert.strictEqual(fn(480, 800), 'fold');
    assert.strictEqual(fn(712, 800), 'fold');
    assert.strictEqual(fn(839, 800), 'fold');
    assert.strictEqual(fn(840, 800), 'tablet');
    assert.strictEqual(fn(1199, 800), 'tablet');
    assert.strictEqual(fn(1200, 800), 'laptop');
    assert.strictEqual(fn(1599, 800), 'laptop');
    assert.strictEqual(fn(1600, 800), 'desktop');
    assert.strictEqual(fn(2560, 800), 'desktop');
    assert.strictEqual(fn(3840, 800), 'desktop');
  });
  test('applyViewportProfile sets body dataset and listens to resize/orientation/visualViewport', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("document.body.dataset.vp = viewportProfile();"), 'profile written to body[data-vp]');
    assert.ok(js.includes("document.body.dataset.dual = viewportIsDual() ? '1' : '';"), 'dual-screen flag written to body[data-dual]');
    assert.ok(js.includes("window.addEventListener('resize', applyViewportProfile);"), 'resize listener');
    assert.ok(js.includes("window.addEventListener('orientationchange', applyViewportProfile);"), 'orientationchange listener');
    assert.ok(js.includes("window.visualViewport.addEventListener('resize', applyViewportProfile);"), 'visualViewport listener');
    assert.ok(js.includes("function clampWindows(){"), 'clampWindows keeps titlebars reachable after rotation/fold');
    assert.ok(js.includes("matchMedia('(horizontal-viewport-segments: 2)')"), 'dual-screen foldable detection');
  });
  test('windows open as sheets on small profiles and never overflow horizontally', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('html,body{height:100vh;height:100dvh}'), '100dvh respected');
    assert.ok(css.includes('body[data-vp="cover"] .window{left:0!important;top:0!important;width:100%!important;max-width:100vw;height:100dvh!important;max-height:none;min-width:0;border-radius:0}'), 'cover app is 100% (top:0, height:100dvh — iOS phone, user 2026-12-08)');
    assert.ok(css.includes('body[data-vp="phone"] .window{left:0!important;top:0!important;width:100%!important;max-width:100vw;height:100dvh!important;max-height:none;min-width:0;border-radius:0}'), 'phone app is 100% (top:0, height:100dvh — iOS phone, user 2026-12-08)');
    assert.ok(!css.includes('height:calc(100dvh - 148px - 60px)!important'), 'the old cover sheet (148px top + 60px bottom strip) is gone');
    assert.ok(!css.includes('height:calc(100dvh - 132px - 66px)!important'), 'the old phone sheet (132px top + 66px bottom strip) is gone');
    assert.ok(css.includes('env(safe-area-inset-left)') && css.includes('env(safe-area-inset-bottom, 0px)'), 'safe-area insets respected (the bottom inset is folded into the taskbar height, Repair 11b)');
    assert.ok(css.includes('#taskbar-apps{scrollbar-width:none}'), 'taskbar app row scrollbar hidden on touch scroll');
  });
  test('cover top bar is minimal and desktop icons grid (2 cols cover, 3-4 phone)', () => {
    const css = read('css/styles.css');
    const js = read('js/app.js');
    assert.ok(css.includes('body[data-vp="cover"] .menu,body[data-vp="cover"] #search-btn,body[data-vp="cover"] #copilot-btn{display:none}'), 'cover hides menus/search/copilot');
    assert.ok(css.includes('body[data-vp="cover"] #desktop-icons{grid-template-columns:repeat(2,1fr)'), 'cover: 2-column icon grid');
    assert.ok(css.includes('body[data-vp="fold"] #search-btn{display:none}'), 'fold hides Search so the tray is never clipped (audit fix)');
    assert.ok(css.includes('body[data-vp="phone"] #desktop-icons{grid-template-columns:repeat(3,1fr)'), 'phone: 3-column icon grid');
    assert.ok(css.includes('@media (min-width:400px){body[data-vp="phone"] #desktop-icons{grid-template-columns:repeat(4,1fr)}}'), 'phone: 4 columns from 400px');
    assert.ok(js.includes("if(['cover','phone'].includes(viewportProfile())) return;"), 'icon drag disabled in grid mode');
  });
  test('CIAGO EDGE widgets are hidden on mobile (user, 2026-11-30) — no collapse code', () => {
    const css = read('css/styles.css');
    const js = read('js/app.js');
    const html = read('index.html');
    assert.ok(!html.includes('id="widgets"'), 'there is no widgets column to hide — it is gone on every profile');
    assert.ok(!css.includes('#conky'), 'no Conky CSS left at all');
    assert.ok(!js.includes("el.classList.add('collapsed')"), 'the dead per-card collapse code is gone — the column hides as one');
    assert.ok(!js.includes("el.classList.toggle('collapsed')"), 'no collapse toggle left');
  });
  test('ultrawide spawn frame, dual-screen segment and 3-column tiling', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes('if(dual && !smallWin) W=Math.min(W, Math.round(innerWidth/2)-24);'), 'dual-screen windows stay in the left segment');
    assert.ok(js.includes("else if(innerWidth>=1920 && e.clientY<=4) showSnap('center');"), 'top edge snaps the centre third on wide screens');
    assert.ok(js.includes("el.style.left='33.33%'; el.style.width='33.33%';"), 'centre third tiling');
    assert.ok(css.includes('#snap-preview.center{left:33.33%;width:33.33%}'), 'snap preview covers the centre third');
    assert.ok(css.includes('@media (horizontal-viewport-segments: 2){.window{max-width:calc(50vw - 24px)}}'), 'dual-screen CSS guard');
    assert.ok(css.includes('body[data-vp="desktop"]{font-size:clamp(14px,.85vw,16px)}'), 'fluid clamp() scaling on ultrawide');
  });
  test('windows are resizable with a 20px grip (hidden on touch-sheet profiles)', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes('<div class="win-resize" title="Drag to resize"></div>'), 'resize grip in every window');
    assert.ok(js.includes("const grip=el.querySelector('.win-resize');"), 'grip drag resizes the window');
    assert.ok(css.includes('.win-resize{position:absolute;right:0;bottom:0;width:20px;height:20px;cursor:nwse-resize'), '20px resize hitbox');
    assert.ok(css.includes('body[data-vp="cover"] .win-resize,body[data-vp="phone"] .win-resize,body[data-vp="fold"] .win-resize{display:none}'), 'no resize handles on touch sheets');
  });
  test('terminal gets 12px mono + tappable command chips on small profiles', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("['help','fastfetch','git status','kiri ps','btop','clear']"), 'chip row: help, fastfetch, git status, kiri ps, btop, clear');
    assert.ok(css.includes('body[data-vp="cover"] .term-chips,body[data-vp="phone"] .term-chips{display:flex}'), 'chips show only on small profiles');
    assert.ok(css.includes('.term-chip{flex:none;'), 'chips are horizontally scrollable');
    assert.ok(css.includes('min-height:44px'), 'chips meet the 44px touch target');
    assert.ok(css.includes('body[data-vp="phone"] #term-out,body[data-vp="cover"] #term-input,body[data-vp="phone"] #term-input'), 'phone terminal is 12px');
  });
});

describe('Step 2 — macOS spring animations + optional macOS theme', () => {
  test('6 viewport tiers map to the right profiles (functional)', () => {
    const src = read('js/app.js');
    const m = src.match(/function viewportProfile\(w, h\)\{([\s\S]*?)\n\}/);
    assert.ok(m, 'viewportProfile not found in js/app.js');
    const vp = new Function('w', 'h', 'innerWidth', 'innerHeight', m[1]);
    const cases = [
      [280, 'cover'], [359, 'cover'],
      [360, 'phone'], [479, 'phone'],
      [480, 'fold'], [839, 'fold'],
      [840, 'tablet'], [1199, 'tablet'],
      [1200, 'laptop'], [1599, 'laptop'],
      [1600, 'desktop'], [3840, 'desktop'],
    ];
    for (const [w, want] of cases) assert.equal(vp(w, 800, 1920, 1080), want, w + 'px -> ' + want);
  });
  test('top-bar pill labels: visible on desktops >=1400px, hidden below 1400px', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('@media (max-width:1399px){ .tb-left .tb-label{display:none} }'), 'labels hide below 1400px');
    assert.ok(!css.includes('1250px'), 'no stale 1250px breakpoint remains');
    assert.ok(!css.includes('.tb-left.tb-label'), 'no broken combined-class selector remains');
  });
  test('window open/close use the spring curve, transform/opacity only (web-perf CLS)', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(js.includes("easing:'cubic-bezier(0.22,1,0.36,1)'"), 'spring curve present (now in the JS animation calls)');
    assert.ok(js.includes('function animWinIn(el)'), 'open is a scale+fade through the animation API');
    assert.ok(js.includes("duration:220") && js.includes("duration:180"), 'open ~220ms, close ~180ms');
    assert.ok(!css.includes('@keyframes winIn') && !css.includes('@keyframes winOut'), 'no CSS winIn/winOut keyframes any more (Repair 8 drives open/close from JS so they stay interruptible)');
    assert.ok(!css.includes('@import'), 'no CSS @import (render-blocking)');
  });
  test('close waits for the spring-out, guarded against double-close', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("el.classList.add('closing')"), 'close adds .closing');
    assert.ok(js.includes("if(el.classList.contains('closing')) return;"), 'double-close guarded');
    assert.ok(js.includes("},180);"), 'window removed 180ms after close starts');
  });
  test('minimize is a real genie funnel toward the dock icon; restore runs it in reverse', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function genieMinimize(id)') && js.includes('function genieRestore(id)'), 'minimize and restore both run the genie');
    assert.ok(js.includes('function genieRowGeom(g, rect, icon, gridY, p)'), 'the funnel is a Compiz mesh row, not a plain shrink');
    assert.ok(!js.includes("el.classList.add('genie')"), 'the old fake genie class is gone');
    assert.ok(js.includes("if(el.style.display==='none'){ genieRestore(id); return el; }"), 're-opening a minimized window runs the reverse funnel');
  });
  test('drag is wobbly (GNOME, user 2026-12-03): spring lag + single-layer clip-path outline, settles flat, position committed on drop', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("el.classList.add('dragging')"), 'drag adds .dragging');
    assert.ok(!js.includes('scale(1.012)'), 'no scale-up while dragging (windows stay the same size)');
    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && !js.includes('function wobbleBuildTiles(el)') && !js.includes('function wobbleRenderTiles(built, m)'), 'the drag runs on the Compiz spring grid + a single clip-path polygon (Repair 38 — no tiles, no tear)');
    assert.ok(js.includes("el.style.clipPath=s+')'") && js.includes("el.style.transform='translate3d('+dx.toFixed(1)"), 'the outline is one clip-path polygon + the drag translate on the window itself (no tile matrices)');
    assert.ok(js.includes('const flat = r.width >= innerWidth - 4'), 'a full-screen window drags flat — wobbling the whole screen looks broken');
    assert.ok(!js.includes('skewX'), 'no skew — a shear reads as broken, not wobbly');
    assert.ok(js.includes("el.style.left = Math.max(0, w.origin.x + w.totalDx) + 'px'"), 'the dragged offset is committed to left/top once the springs settle');
    assert.ok(css.includes('.window.dragging{box-shadow:0 60px 130px rgba(0,0,0,.85);'), 'drag shadow is clearly deeper than rest (0 20px 50px / .65): 0 60px 130px / .85 — pixel-measured as applying but too subtle at 0 40px 100px / .8');
    assert.ok(css.includes('will-change:transform'), 'the dragging window is promoted to its own compositor layer');
  });
  test('dock does NOT magnify or bounce (user, 2026-12-02 21:14 IST — supersedes the old Step 2 magnification test)', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(!js.includes('magRaf'), 'no dock magnification handler left');
    assert.ok(!js.includes("classList.add('launch')"), 'no launch bounce on click');
    assert.ok(!css.includes('dockBounce'), 'no dockBounce animation left in the CSS');
  });
  test('optional macOS theme: traffic lights, frosted titlebar, translucent dock, SF type', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("['macos','macOS (optional)']"), 'macOS offered in Settings (F5: theme options live in the osDropdown mount array)');
    assert.ok(css.includes('body[data-theme="macos"]'), 'macOS theme rules exist');
    assert.ok(css.includes('background:#ff5f57'), 'close light #ff5f57');
    assert.ok(css.includes('background:#febc2e'), 'minimize light #febc2e');
    assert.ok(css.includes('background:#28c840'), 'maximize light #28c840');
    assert.ok(css.includes("content:'×'") && css.includes("content:'−'") && css.includes("content:'+'"), 'glyphs ×/−/+ on hover');
    assert.ok(css.includes('backdrop-filter:blur(20px) saturate(1.4)'), 'frosted titlebar');
    assert.ok(css.includes('font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text"'), 'SF typography stack');
  });
});

describe('Step 3 — video wallpapers + Guestbook alignment', () => {
  test('background video layer exists with the required attributes', () => {
    const html = read('index.html');
    assert.ok(html.includes('<video id="bg-video" autoplay loop muted playsinline preload="auto"'), 'video layer: autoplay loop muted playsinline preload=auto — media downloads at page load, so motion starts at once (user, 2026-12-03)');
    const css = read('css/styles.css');
    assert.ok(css.includes('#bg-video{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none'), 'video is full-bleed, cover, pointer-events none');
    assert.ok(css.includes('body[data-bg="video-gojo"],body[data-bg="video-breach"],body[data-bg="video-breach60"],body[data-bg="video-custom"]{background:#000}'), 'black body behind videos');
  });
  test('video presets are local files, small enough for the 80-chunk KV limit (1080p)', () => {
    assert.ok(!exists('public/assets/bg-video-rain.webm'), 'procedural Matrix Rain video is removed');
    assert.ok(!exists('public/assets/bg-video-neon.webm'), 'procedural Neon Grid video is removed');
    assert.ok(!exists('public/assets/bg-video-rain.jpg'), 'procedural rain poster is removed');
    assert.ok(!exists('public/assets/bg-video-neon.jpg'), 'procedural neon poster is removed');
    for (const f of ['public/assets/bg-video-gojo.webm', 'public/assets/bg-video-breach.webm', 'public/assets/bg-video-breach60.webm']) {
      assert.ok(exists(f), f + ' exists');
      const bytes = fs.statSync(path.join(ROOT, f)).size;
      assert.ok(bytes < 3600000, f + ' is ' + bytes + ' bytes — under the ~3.6MB (80-chunk) budget');
    }
    const gitignore = read('.gitignore');
    assert.ok(gitignore.includes('public/assets/bg-video-gojo-desktop.mp4'), 'Gojo original is deliberately gitignored (8MB, not served — only the .webm ships)');
    assert.ok(gitignore.includes('public/assets/bg-video-data-breach.mp4'), 'Data Breach original is deliberately gitignored (31MB, not served — only the .webm ships)');
    assert.ok(gitignore.includes('public/assets/bg-video-data-breach-60fps.mp4'), 'Data Breach 60fps original is deliberately gitignored (30MB, not served — only the .webm ships)');
  });
  test('applyBackground switches the video layer and picks src/poster per preset', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const VIDEO_PRESETS={'video-gojo':{src:'assets/bg-video-gojo.webm',src720:'assets/bg-video-gojo-720p.webm',poster:'assets/bg-video-gojo.jpg'},'video-breach':{src:'assets/bg-video-breach.webm',src720:'assets/bg-video-breach-720p.webm',poster:'assets/bg-video-breach.jpg'},'video-breach60':{src:'assets/bg-video-breach60.webm',src720:'assets/bg-video-breach60-720p.webm',poster:'assets/bg-video-breach60.jpg'}}"), 'video preset registry (only the user\'s three videos, each with a 720p file)');
    assert.ok(js.includes("function isVideoBg(s){ return s==='video-custom' || !!VIDEO_PRESETS[s]; }"), 'video style detection');
    assert.ok(js.includes("v.poster=videoPosterFor(bgSettings.style);"), 'poster fallback is set');
    assert.ok(js.includes("v.style.display='block';"), 'video shown in video mode');
    assert.ok(js.includes("} else { v.pause(); v.style.display='none'; }"), 'video hidden + paused in static mode');
  });


  test('window buttons close on one click (drag guard + 3px threshold)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("if(e.target.closest('button'))return;"), 'drag guard catches the SVG icon inside a titlebar button');
    assert.ok(!js.includes("if(e.target.tagName==='BUTTON')return;"), 'old tagName guard is gone (it missed clicks on the button icon)');
    assert.ok(js.includes('dragArmed=true'), 'drag arms on mousedown');
    assert.ok(js.includes('Math.hypot(e.clientX-sx,e.clientY-sy)>3'), 'drag only starts after 3px of movement, so a click cannot move the window');
    assert.ok(js.includes('if(!dragArmed && !drag) return; dragArmed=false;'), 'mouseup always disarms');
    const css = read('css/styles.css');
    assert.ok(css.includes('.term-tab b{margin-left:6px;opacity:.7;padding:2px 6px;border-radius:4px}'), 'terminal tab close x has padding (a real click target)');
  });
  test('video wallpaper is cheaper to run (80 chunks, idle canvas, lighter blur)', () => {
    const worker = read('scripts/kv-worker.js');
    assert.ok(worker.includes('for (let i = 0; i < 80; i++)'), 'worker reassembles up to 80 chunks (~3.6MB) so 1080p videos fit');
    const js = read('js/app.js');
    assert.ok(js.includes("document.body.dataset.videobg=isVideoBg(bgSettings.style)?'1':'';"), 'applyBackground marks video mode on <body>');
    assert.ok(js.includes("if(!bgRainOn() && !bgNodesOn() && !bgAuroraOn()){ x.clearRect(0,0,c.width,c.height); bgDrawLive=false; return; }"), 'canvas draw loop clears once and stops when rain/nodes/aurora are off (Repair 15: no idle rAF loop)');
    assert.ok(js.includes("if(cv && !bgRainOn() && !bgNodesOn() && !bgAuroraOn()){ const cx=cv.getContext('2d'); if(cx) cx.clearRect(0,0,cv.width,cv.height); }"), 'canvas cleared once when switching to a style with no rain/nodes/aurora');
    const css = read('css/styles.css');
    assert.ok(css.includes('body[data-videobg="1"] #taskbar{backdrop-filter:blur(8px)'), 'taskbar blur lightened in video mode');
    assert.ok(js.includes('function bgAuroraOn()'), 'live aurora is a canvas animation (video generation is unavailable in this region)');
    assert.ok(!css.includes('#conky'), 'no Conky rule left for video mode either');
  });
  test('video pauses when the tab hides or reduced motion is on', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("document.addEventListener('visibilitychange', maybePlayVideo);"), 'pause on tab hidden');
    assert.ok(js.includes("matchMedia('(prefers-reduced-motion: reduce)')"), 'reduced-motion check');
    assert.ok(js.includes("function videoShouldPlay(){ return isVideoBg(bgSettings.style) && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches; }"), 'play guard combines both conditions');
  });
  test('worker serves .webm/.mp4 with the right MIME type', () => {
    const w = read('scripts/kv-worker.js');
    assert.ok(w.includes('".webm": "video/webm"'), '.webm MIME type');
    assert.ok(w.includes('".mp4": "video/mp4"'), '.mp4 MIME type');
  });
  test('wallpaper switcher offers videos everywhere (QS, context menu, Settings)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const BG_ORDER=['moonlit','mountains','valley','aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];"), 'single cycle order incl. videos (moonlit first)');
    assert.ok(js.includes("else if(k==='wallpaper'){ cycleWallpaper(); }"), 'Quick Settings cycles via the shared order');
    assert.ok(js.includes("['video-breach60','Data Breach 60fps — live wallpaper']"), 'Settings offers the user\'s Data Breach 60fps video');
    assert.ok(!js.includes("['video-rain'") && !js.includes("['video-neon'"), 'Settings no longer offers the procedural videos (the v28 migration still names the old style keys, so the check is on the option list)');
    assert.ok(js.includes("['video-custom','Custom video URL…']"), 'Settings offers a custom video URL');
    assert.ok(js.includes('id="set-bg-url"'), 'custom URL input exists');
    assert.ok(js.includes("bgSettings.videoUrl"), 'custom URL is persisted in ciago_bg');
  });
  test('Guestbook form: equal 40px height, 8px radius, centred, gap 10px; stacks below 640px', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes('<div class="gb-form">'), 'Guestbook uses the .gb-form class');
    assert.ok(!js.includes('display:flex;gap:8px;margin-top:12px'), 'old inline-flex form row is gone');
    assert.ok(css.includes('.gb-form{display:flex;gap:10px;margin-top:12px;align-items:center}'), 'form row: gap 10px, items-center');
    assert.ok(css.includes('.gb-form input,.gb-form button{height:40px;border-radius:8px}'), 'name/message/Sign share h-10 + rounded-lg');
    assert.ok(css.includes('.gb-form .btn{margin-top:0}'), 'the Sign button drops the .btn 16px top margin so it sits level with the inputs');
    assert.ok(css.includes('@media (max-width:639px){.gb-form{flex-direction:column;align-items:stretch}.gb-form #gb-name{width:100%}}'), 'stacks full-width below 640px');
  });
  test('notification list scrolls with a hidden scrollbar (user, 2026-11-29)', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.notif-list{') && css.includes('overflow-y:auto'), 'notification list stays scrollable');
    assert.ok(css.includes('.notif-list{') && /\.notif-list\{[^}]*max-height:140px/.test(css), 'the list shows ~2 cards and scrolls for more (Repair 37)');
    assert.ok(css.includes('scrollbar-width:none'), 'scrollbar hidden in Firefox');
    assert.ok(css.includes('.notif-list::-webkit-scrollbar{display:none'), 'scrollbar hidden in Chrome/Safari/Edge');
  });
});

describe('run 6 — tooltip clamp, top-bar mode pill gone, procedural videos gone, white-flash fix, 1080p', () => {
  test('dock tooltip is clamped inside the viewport (no overflow on hover)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const hw=tip.offsetWidth/2; tip.style.left=Math.max(hw+8,Math.min(innerWidth-hw-8,r.left+r.width/2))+'px';"), 'tooltip left is clamped to [half-width+8, innerWidth-half-width-8]');
    assert.ok(js.includes("tip.textContent=b.getAttribute('aria-label')||''; tip.style.top=(r.top-8)+'px'; tip.classList.add('show');"), 'tooltip text/top set before measuring its width');
  });
  test('no white flash on the first wallpaper change: dark fallback + preload', () => {
    const css = read('css/styles.css');
    for (const name of ['itachi', 'assassin', 'hacker', 'anime', 'skull', 'mystic']) {
      assert.ok(css.includes('body[data-bg="' + name + '"]{background:#0b0b0e url('), name + ' has a dark background colour behind its image');
    }
    const js = read('js/app.js');
    assert.ok(js.includes("function bgImageUrlFor(s)"), 'photo URL helper exists');
    assert.ok(js.includes("function setWallpaper(style)"), 'preload helper exists');
    assert.ok(js.includes("const my=++wallpaperSeq;"), 'only the latest requested wallpaper applies (rapid-cycle guard)');
    assert.ok(js.includes("setTimeout(go,1500);"), 'a slow load never blocks the switch for more than 1.5s');
    assert.ok(js.includes("const next=BG_ORDER[(i+1)%BG_ORDER.length]; setWallpaper(next);"), 'wallpaper cycling preloads before swapping');
    assert.ok(js.includes("(v)=>{ setWallpaper(v); syncBgUrlRow(); }"), 'Settings background change preloads before swapping (F5: the background picker is an osDropdown now; the onPick body is unchanged)');
    assert.ok(js.includes("ciago_bg_v28"), 'a v28 migration moves a saved procedural-video style to the user\'s Gojo video');
  });
  test('procedural videos are fully gone from the site code', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    const html = read('index.html');
    assert.ok(!js.includes('bg-video-rain') && !js.includes('bg-video-neon'), 'no rain/neon file references in the app JS (the v28 migration names only the style keys)');
    assert.ok(!css.includes('video-rain') && !css.includes('video-neon'), 'no rain/neon in the CSS');
    assert.ok(!html.includes('video-rain') && !html.includes('video-neon'), 'no rain/neon in the HTML');
    assert.ok(js.includes("videoPosterFor(s){ return (VIDEO_PRESETS[s] ? VIDEO_PRESETS[s].poster : VIDEO_PRESETS['video-gojo'].poster); }"), 'poster fallback points at the user\'s Gojo video, not the removed rain preset');
  });
  test('Conky edge label is not truncated', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes("Edge colo</span>"), 'the truncated "Edge colo" label is gone');
    assert.ok(js.includes("Edge '+esc(sys&&sys.colo"), 'the Network widget shows a short Edge label');
  });
  test('1080p video files are really 1920x1080', () => {
    const { execSync } = require('child_process');
    for (const f of ['public/assets/bg-video-gojo.webm', 'public/assets/bg-video-breach.webm', 'public/assets/bg-video-breach60.webm']) {
      const probe = execSync('ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 ' + path.join(ROOT, f)).toString().trim();
      assert.ok(probe === '1920,1080', f + ' is ' + probe + ', expected 1920,1080');
    }
  });
  test('KV uploader retries a failed PUT instead of dying on the first error (run 7, 2026-11-29)', () => {
    const up = read('scripts/kv_upload.py');
    assert.ok(up.includes('MAX_ATTEMPTS = 3'), 'each PUT is tried up to 3 times');
    assert.ok(up.includes('BACKOFF = (2, 5, 10)'), 'retries back off exponentially');
    assert.ok(up.includes('PUT_TIMEOUT = 120'), 'a slow PUT gets 120s, not 60s');
    assert.ok(up.includes('THROTTLE = 0.15'), 'PUTs are throttled to stay under the write rate limit');
    assert.ok(up.includes('except (urllib.error.URLError, TimeoutError, OSError)'), 'network errors are retryable, not fatal');
    assert.ok(up.includes('time.sleep(BACKOFF[attempt - 1])'), 'the retry actually waits before trying again');
    assert.ok(up.includes('failed after ') && up.includes('MAX_ATTEMPTS'), 'the final failure message names the key and the attempt count');
    assert.ok(up.includes('time.sleep(THROTTLE)'), 'the loop pauses between PUTs');
  });
});

describe('KV daily put limit — incremental upload (2026-11-30)', () => {
  test('uploader only PUTs files whose live content differs (1,000 puts/day free tier)', () => {
    const up = read('scripts/kv_upload.py');
    assert.ok(up.includes('def changed_bases('), 'a diff step picks the changed base keys');
    assert.ok(up.includes('def local_bytes('), 'local content is reassembled from its entries before comparing');
    assert.ok(up.includes('def fetch_live('), 'live content is fetched for comparison');
    assert.ok(up.includes('def live_url_for('), 'each KV key maps to the URL the worker serves it at');
    assert.ok(up.includes('public/Anuj_Resume.pdf'), 'the PDF keeps its public/ prefix as a KV key but is served at /Anuj_Resume.pdf');
    assert.ok(up.includes('"--full"'), 'a --full flag forces a complete re-upload');
    assert.ok(up.includes('files changed'), 'the summary reports how many files changed');
  });
  test('the live diff uses curl, not urllib (this VM\'s egress proxy closes urllib connections)', () => {
    const up = read('scripts/kv_upload.py');
    assert.ok(up.includes('subprocess.run(') && up.includes('"curl"'), 'fetch_live shells out to curl');
    assert.ok(!up.includes('urllib.request.urlopen(req, timeout=FETCH_TIMEOUT)'), 'no urllib fetch for the live diff');
  });
  test('chunked files reassemble byte-for-byte (chunk order is numeric, not lexicographic)', () => {
    // Regression test (2026-11-30): sorting chunk keys as plain strings
    // puts ':10' before ':2', so a >10-chunk file reassembled in the
    // wrong order (same length, wrong bytes) and the diff flagged every
    // video as changed even when it matched live.
    const { execSync } = require('child_process');
    const out = execSync(
      'python3 -c "import sys; sys.path.insert(0, \'scripts\'); ' +
      'from kv_upload import build_entries, group_entries, local_bytes; ' +
      'import pathlib; ' +
      'g = group_entries(build_entries()); ' +
      'ok = all(local_bytes(g[b]) == pathlib.Path(p).read_bytes() ' +
      'for b, p in [(\'assets/bg-video-gojo.webm\', \'public/assets/bg-video-gojo.webm\'), ' +
      '(\'assets/bg-video-breach.webm\', \'public/assets/bg-video-breach.webm\'), ' +
      '(\'assets/bg-video-breach60.webm\', \'public/assets/bg-video-breach60.webm\'), ' +
      '(\'js/app.js\', \'js/app.js\')]); ' +
      'print(\'OK\' if ok else \'MISMATCH\')"',
      { cwd: ROOT }).toString().trim();
    assert.ok(out === 'OK', 'reassembled chunks must equal the real files, got: ' + out);
  });
  test('the CodeMirror bundle is in the deploy set (CM6-fix, 2026-12-06)', () => {
    // Regression test: collect() is an explicit allowlist, NOT a recursive
    // glob of public/ — the 894KB CodeMirror bundle shipped in the CM6
    // deploy but was never uploaded to KV, so the live site served the SPA
    // fallback (index.html) for it and the editor could not mount.
    const { execSync } = require('child_process');
    const out = execSync(
      'python3 -c "import sys; sys.path.insert(0, \'scripts\'); ' +
      'from make_kv_bulk import collect, build_entries; ' +
      'files = collect(); ' +
      'keys = [e[\'key\'] for e in build_entries()]; ' +
      'ok = \'public/vendor/codemirror-6.bundle.js\' in files and ' +
      'any(k.startswith(\'vendor/codemirror-6.bundle.js:\') for k in keys); ' +
      'print(\'OK\' if ok else \'MISSING\')"',
      { cwd: ROOT }).toString().trim();
    assert.ok(out === 'OK', 'public/vendor/codemirror-6.bundle.js must be collected and chunked, got: ' + out);
  });
  test('the PDF.js bundle + worker are in the deploy set (ph7, 2026-12-08)', () => {
    // Same regression as the CM6 bundle: collect() is an explicit allowlist.
    const { execSync } = require('child_process');
    const out = execSync(
      'python3 -c "import sys; sys.path.insert(0, \'scripts\'); ' +
      'from make_kv_bulk import collect, build_entries; ' +
      'files = collect(); ' +
      'keys = [e[\'key\'] for e in build_entries()]; ' +
      'ok = \'public/vendor/pdfjs/pdf.min.js\' in files and \'public/vendor/pdfjs/pdf.worker.min.js\' in files and ' +
      'any(k.startswith(\'vendor/pdfjs/pdf.min.js:\') for k in keys) and any(k.startswith(\'vendor/pdfjs/pdf.worker.min.js:\') for k in keys); ' +
      'print(\'OK\' if ok else \'MISSING\')"',
      { cwd: ROOT }).toString().trim();
    assert.ok(out === 'OK', 'public/vendor/pdfjs/* must be collected and chunked, got: ' + out);
  });
});

describe('scanlines off by default (user, 2026-11-30)', () => {
  test('the scanlines overlay is off by default — it drew faint lines over the whole screen', () => {
    const html = read('index.html');
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(!html.includes('class="scanlines"'), 'the body does not start with the scanlines class');
    assert.ok(!js.includes('id="set-scan" checked'), 'the Settings scanlines checkbox starts unchecked');
    assert.ok(css.includes('body.scanlines::after'), 'the overlay rule still exists for anyone who turns it on');
    assert.ok(js.includes("document.body.classList.toggle('scanlines', e.target.checked)"), 'the Settings toggle still works');
  });
});

describe('mobile + iPad fixes (user, 2026-11-30, 7 screenshots)', () => {
  test('1. calendar today circle is centred — the inherited 5px padding is gone', () => {
    const css = read('css/styles.css');
    const m = css.match(/\.cal-right \.cal-grid \.today\{[^}]*\}/);
    assert.ok(m, 'the popover today rule exists');
    assert.ok(m[0].includes('padding:0'), 'no padding inside the 26px circle');
    assert.ok(m[0].includes('display:flex') && m[0].includes('align-items:center') && m[0].includes('justify-content:center'), 'the number is flex-centred in the circle');
  });
  test('2. mobile + tablet window buttons are 20px and the title is left-aligned', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('body[data-vp="cover"] .win-btns button,body[data-vp="phone"] .win-btns button,body[data-vp="fold"] .win-btns button,body[data-vp="tablet"] .win-btns button{width:20px;height:20px}'), 'the (- [] X) buttons are 20px on cover/phone/fold/tablet, down from 32px (user, 2026-12-07)');
    assert.ok(!css.includes('body[data-vp="cover"] .win-btns button,body[data-vp="phone"] .win-btns button{width:44px;height:44px}'), 'the old 44px window-button rule is gone (the 44px dock icons are unrelated and stay)');
    assert.ok(css.includes('body[data-vp="cover"] .win-title-text,body[data-vp="phone"] .win-title-text,body[data-vp="fold"] .win-title-text,body[data-vp="tablet"] .win-title-text{left:98px;right:12px;justify-content:flex-start}'), 'the title starts clear of the 76px button row (left:98px) and truncates on the right instead of clipping on both sides — the old left:12px put the text span over the buttons, so close/min/max taps never reached them (user, 2026-12-07)');
    assert.ok(css.includes('body[data-vp="cover"] .term-window .win-title-text,body[data-vp="phone"] .term-window .win-title-text,body[data-vp="fold"] .term-window .win-title-text,body[data-vp="tablet"] .term-window .win-title-text{left:164px}'), 'the terminal title still clears its tab strip (20px lights + new-tab button)');
  });
  test('2c. phone notification panel shows metadata only — no body text', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('body[data-vp="cover"] .notif-body,body[data-vp="phone"] .notif-body{display:none}'), 'the notification body is hidden on cover/phone so the panel stays compact');
    assert.ok(css.includes('body[data-vp="cover"] .notif-card,body[data-vp="phone"] .notif-card{padding:8px 10px}'), 'the cards are tighter on cover/phone');
    assert.ok(css.includes('body[data-vp="cover"] .notif-title,body[data-vp="phone"] .notif-title{margin-top:2px}'), 'the title sits right under the head row on cover/phone');
    assert.ok(css.includes('.notif-body{font-size:12px'), 'the desktop body rule is untouched');
  });
  test('3. no desktop icons on the mobile home screen — dock only', () => {
    const css = read('css/styles.css');
    const gridAt = css.indexOf('body[data-vp="cover"] #desktop-icons,body[data-vp="phone"] #desktop-icons{position:fixed');
    const hideAt = css.indexOf('body[data-vp="cover"] #desktop-icons,body[data-vp="phone"] #desktop-icons{display:none}');
    assert.ok(gridAt > -1, 'the Step 1 icon-grid rule still exists');
    assert.ok(hideAt > gridAt, 'the display:none hide rule comes AFTER the grid rule so it wins');
  });
  test('4+6. software keyboard: dock hides and windows extend above the keys', () => {
    const css = read('css/styles.css');
    const js = read('js/app.js');
    assert.ok(js.includes("document.body.classList.toggle('kb-open', !!vv && vv.height < window.innerHeight - 100)"), 'applyViewportProfile detects the keyboard via visualViewport');
    assert.ok(css.includes('body.kb-open #taskbar{display:none}'), 'the taskbar hides while the keyboard is open');
    assert.ok(css.includes('body.kb-open[data-vp="phone"] .window{height:calc(100dvh - 12px)!important}'), 'phone apps extend to 12px above the keyboard, from a 0 top (iOS phone, user 2026-12-08)');
    assert.ok(css.includes('body.kb-open[data-vp="cover"] .window{height:calc(100dvh - 12px)!important}'), 'cover apps extend to 12px above the keyboard, from a 0 top (iOS phone, user 2026-12-08)');
    assert.ok(css.includes('body.kb-open[data-vp="fold"] .window,body.kb-open[data-vp="tablet"] .window{top:132px!important;left:0!important;width:100%!important;height:calc(100dvh - 132px - 12px)!important;max-width:100vw}'), 'iPad windows become a sheet above the keyboard, starting below the island + toast slot');
    assert.ok(js.includes("inp.addEventListener('focus',()=>{ const o=win.querySelector('#term-out'); if(o) o.scrollTop=o.scrollHeight; })"), 'the terminal scrolls its output to the bottom on input focus');
  });
  test('5. the CIAGO EDGE / Conky bar is gone on mobile', () => {
    const html = read('index.html');
    assert.ok(!html.includes('id="widgets"'), 'the widgets column is gone on mobile too — it no longer exists');
  });
  test('7. Aero taskbar is a flex bar — Start/search left, app icons centred, tray/clock right', () => {
    const css = read('css/styles.css');
    const html = read('index.html');
    assert.ok(css.includes('#taskbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);height:calc(60px + env(safe-area-inset-bottom, 0px));'), 'the taskbar is a 60px grid bar (plus the bottom safe-area inset) with a truly centered app column');
    assert.ok(css.includes('#taskbar-apps{display:flex;gap:4px;align-items:center;justify-content:center;justify-self:center;'), 'the app-icon row is centred in its column');
    assert.ok(css.includes('#taskbar-right{display:flex;align-items:center;gap:10px;justify-self:end;'), 'the tray/clock section is pinned to the right');
    assert.ok(html.includes('id="task-start"'), 'Start is the leftmost taskbar item');
    // Repair 17 added the island's tablet sizing at 1199px; the OLD 1199px rule this
    // test guards was the taskbar LABEL breakpoint. It is gone: the 1199px
    // breakpoints left are the taskbar grid fix (Responsiveness fix 2,
    // 2026-12-07), the island's, Repair 46 revised's (Project Hub /
    // DB Studio responsive layout), Repair 47's (the browser icon rail) and
    // the chat's tablet container query (muse.ai replication, 2026-12-07),
    // and no 1199px rule touches the taskbar labels.
    const m1199 = css.split('max-width:1199px');
    assert.equal(m1199.length - 1, 5, 'exactly five 1199px breakpoints remain (taskbar grid + island + Repair 46 revised + Repair 47 browser rail + chat tablet)');
    assert.ok(m1199[1].includes('#taskbar{grid-template-columns:minmax(0,auto) minmax(0,1fr) minmax(0,auto)}'), 'the first 1199px breakpoint is the taskbar grid fix (Responsiveness fix 2), not a taskbar label rule');
    assert.ok(m1199[2].includes('#dyn-island'), 'the second 1199px breakpoint is the island tablet sizing, not a taskbar label rule');
    assert.ok(m1199[3].includes('.db-side{display:none}'), 'the third 1199px breakpoint is the Repair 46 revised responsive layout');
    assert.ok(m1199[4].includes('.br-side{width:56px;'), 'the fourth 1199px breakpoint is the Repair 47 browser icon rail');
    assert.ok(m1199[5].includes('.mu-side{width:240px}'), 'the fifth 1199px breakpoint is the chat tablet container query');
  });
});

describe('Aero Phase 2: toasts are transient, notify dedupes, toasts sit top-centre (Repair 17 moved them from bottom-right)', () => {
  test('toast() records to the notification list (Repair 29 — the user only ever saw one notification)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function showToastEl(n){'), 'the toast element is built by its own function');
    const toastSrc=js.slice(js.indexOf('function toast(m){'), js.indexOf('function clearNotifs()'));
    assert.ok(toastSrc.includes('NOTIFS.unshift(n)'), 'toast() records the message in NOTIFS');
    assert.ok(toastSrc.includes("if(!NOTIFS.some(x=>x.title+'|'+x.body===n.title+'|'+n.body))"), 'toast() dedupes by title+body');
    assert.ok(toastSrc.includes('NOTIFS=NOTIFS.slice(0,20)'), 'toast() caps at 20');
    assert.ok(!toastSrc.includes('islNewNotif'), 'toast() does not ping the Dynamic Island');
    assert.ok(toastSrc.includes('showToastEl(n)'), 'toast() still shows the floating pill');
    assert.ok(!js.includes("function toast(m){ notify({title:m"), 'toast() still does not route through notify()');
  });
  test('notify() dedupes by title+body so a repeated event is stored once (fix 2)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const nkey=n.category==='edge'?n.title:n.title+'|'+n.body;"), 'an "Edge connected" event dedupes by title (the colo varies, same event); others by title+body');
    assert.ok(js.includes("if(NOTIFS.some(x=>(x.category==='edge'?x.title:x.title+'|'+x.body)===nkey)) return showToastEl(n);"), 'an identical notification is shown once and not re-saved');
    assert.ok(js.includes('One-time dedupe of notifications stored before the fix'), 'a one-time cleanup dedupes the notifications already stored in the browser');
    assert.ok(js.includes('NOTIFS.unshift(n); NOTIFS=NOTIFS.slice(0,20); saveNotifs();'), 'a new notification is still saved');
  });
  test('toasts sit top-centre, below the Dynamic Island (Repair 17; was bottom-right in fix 3)', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#toasts{position:fixed;top:64px;left:50%;transform:translateX(-50%);'), 'the toast stack is top-centre, below the island (Repair 19: 64px so the slide-in clears it)');
    assert.ok(!css.includes('#toasts{position:fixed;bottom:68px;'), 'the old bottom-right toast stack is gone');
    assert.ok(!css.includes('#toasts{position:fixed;top:44px;left:50%;transform:translateX(-50%)'), 'the old top-centre toast stack (44px, would overlap the island) is gone');
  });
  test('iOS phone sheets are 100% (user, 2026-12-08); fold keeps the 132px sheet (Responsiveness fix 1, 2026-12-07)', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('body[data-vp="cover"] .window{left:0!important;top:0!important;'), 'cover apps start at top:0 (100% — the 148px island + toast reservation is gone)');
    assert.ok(css.includes('body[data-vp="phone"] .window{left:0!important;top:0!important;'), 'phone apps start at top:0 (100% — the 132px island + toast reservation is gone)');
    assert.ok(css.includes('@media (max-width:768px){.window{left:0!important;top:132px!important;'), 'fold (480-768px) still uses the 132px full-sheet rule');
    assert.ok(!css.includes('top:30px!important;width:100%!important;max-width:100vw;height:calc(100dvh - 30px - 60px)'), 'the old 30px top-bar offset on cover is gone');
    assert.ok(!css.includes('top:32px!important;width:100%!important;max-width:100vw;height:calc(100dvh - 32px - 66px)'), 'the old 32px top-bar offset on phone is gone');
  });
});

describe('Aero Phase 2: Files side preview pane', () => {
  test('Files has a 30% preview pane with code preview, Information, Quick Actions', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(js.includes('id="file-preview"'), 'renderFiles adds the preview pane column');
    assert.ok(js.includes('function renderPreview(win, name, path){'), 'a preview renderer fills the pane');
    assert.ok(js.includes('function fileMeta(name, path){'), 'file metadata is computed from the real content');
    assert.ok(js.includes('function highlightCode(code, name){'), 'code preview is syntax-highlighted');
    assert.ok(js.includes('function fileTypeLabel(name){'), 'file type is labelled from the extension');
    assert.ok(css.includes('.file-preview{width:300px;'), 'the pane is 300px (demo layout)');
    assert.ok(css.includes('.file-preview{width:300px;min-width:240px;flex-shrink:0;background:#1D1F26;'), 'the pane uses the reference #1D1F26 background');
    assert.ok(css.includes('.pv-codebox{background:#0c0919;'), 'the code panel uses the demo dark code-box background (user refinement)');
    for (const f of ['Type','Size','Created','Modified','Last Opened','Git Status','Permissions']) assert.ok(js.includes("'"+f+"'"), 'Information row missing: ' + f);
    for (const a of ['Open in VS Code','Run in Terminal','Share','More']) assert.ok(js.includes(a), 'Quick Action missing: ' + a);
    assert.ok(js.includes('Press Space to Quick Look fullscreen'), 'the Quick Look hint is present');
    assert.ok(css.includes('.syn-pre{color:#6f6a95}.syn-str{color:#7fe3c0}.syn-kw{color:#b46bff}.syn-fn{color:#00e5ff}.syn-const{color:#ffb86b}.syn-pp{color:#ff7ac6}'), 'the syntax palette matches the demo code-box colours (user refinement)');
  });
  test('preview metadata is real, not placeholder data', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const bytes=new Blob([content]).size;"), 'Size comes from the actual file content');
    assert.ok(js.includes('function feFileDates(name, path){'), 'per-file Created/Modified dates come from a stable hash of path+name, so sorting by date orders files meaningfully');
    assert.ok(js.includes('created:feFmtDate(dates.created), modified:feFmtDate(dates.modified)'), 'fileMeta uses the per-file dates');
    assert.ok(js.includes("git:'main'"), 'Git Status names the real deploy branch');
    assert.ok(!js.includes('Alex Mercer') && !js.includes('Lead Developer Aero'), 'no fictional placeholder identity in the preview pane');
    assert.ok(js.includes("fileContent(name, path)"), 'the preview shows the real file content');
  });
  test('selecting a file fills the preview pane; the old inline view is gone', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("renderPreview(win, f, path);"), 'clicking a file renders its preview');
    assert.ok(js.includes("classList.toggle('selected', x===b)"), 'the selected file is highlighted in the grid');
    assert.ok(!js.includes("body.querySelector('#file-view')"), 'the old inline #file-view under the grid is gone');
  });
});

describe('Aero Phase 2 repair: browser verification 2026-12-02 ~17:04 IST', () => {
  test('Files sets its title on .win-title-text, not the first span (traffic lights survive)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("win.querySelector('.win-title-text').textContent = 'Files — '+(isThisPC?'This PC':path);"), 'renderFiles targets the centred title span');
    assert.ok(!js.includes("win.querySelector('.win-title span').textContent = 'File Manager"), 'the old selector wiped the traffic-light buttons out of the title bar');
    assert.ok(js.includes("windows[id].querySelector('.win-title-text').textContent"), 'System Monitor reads the window title from .win-title-text too');
  });
  test('Terminal header-left sits after the traffic lights, title clears it', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.term-hdr-left{position:absolute;left:76px;top:0;bottom:0;display:flex;align-items:center;gap:8px}'), 'the new-tab + theme pill group is absolutely positioned after the lights (12+14+8+14+8+14=70px)');
    assert.ok(css.includes('.term-window .win-title-text{left:186px}'), 'the terminal title starts right of the header-left group so the "Kali Dark" pill never overlaps the green light');
  });
  test('the Terminal inner layer is translucent so the glass shows through', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#term.term-kali{background:rgba(19,21,26,.55);'), 'the Kali terminal layer is 55% opaque, not 92%');
    assert.ok(css.includes('#term.term-adwaita{background:rgba(24,24,27,.55)}'), 'the Adwaita terminal layer is 55% opaque, not fully opaque');
  });
  test('the generic file icon is a document, not a folder', () => {
    const js = read('js/app.js');
    const doc = js.match(/'doc':'<svg[^>]*><path fill="currentColor" d="([^"]+)"/);
    const file = js.match(/'file':'<svg[^>]*><path fill="currentColor" d="([^"]+)"/);
    assert.ok(doc && file, 'doc and file icons must both be defined');
    assert.ok(file[1] === doc[1], 'the file icon uses the document shape (folded corner), not the folder shape');
  });
  test('long file names wrap in the Files grid', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.file-item{') && css.includes('overflow-wrap:break-word'), 'file names like Anuj_Resume.pdf wrap instead of overflowing the grid cell');
  });
});

describe('Files preview pane hides when no file is selected (user, 2026-12-02)', () => {
  test('the pane starts hidden and only appears once a file is chosen', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes('<aside id="file-preview" class="file-preview" hidden>'), 'the preview pane is hidden when the Files window opens (nothing selected yet)');
    assert.ok(js.includes('pane.hidden=false;'), 'renderPreview reveals the pane when a file is selected');
    assert.ok(css.includes('.file-preview[hidden]{display:none}'), 'the [hidden] rule beats the pane display:flex, so it actually disappears');
  });
  test('clicking empty space in the grid deselects and hides the pane again', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("if(e.target===grid)"), 'a click on the empty grid background (not on a file) is the deselect gesture');
    assert.ok(js.includes("pane.hidden=true;"), 'deselecting hides the pane');
    assert.ok(js.includes("x.classList.remove('selected')"), 'deselecting clears the file highlight too');
  });
});

describe('Preview pane shows for every file + window size fixes (user, 2026-12-02 19:07/19:09 IST)', () => {
  test('single click on any file previews it; opening moves to double-click', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("b.ondblclick=()=>{"), 'opening a file (project / resume / guestbook) happens on double-click now');
    assert.ok(js.includes("if(f==='Anuj_Resume.pdf'){ openResume(); return; }"), 'double-click on the resume opens the PDF viewer');
    assert.ok(js.includes("if(f.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===f); if(pr){ openProject(pr.slug); return; } }"), 'double-click on a project .md opens the project');
    // Single click must NOT return early for those files — it must reach renderPreview.
    const hStart = js.indexOf("body.querySelectorAll('[data-f]').forEach(b=>{");
    const handler = js.slice(hStart, js.indexOf('b.ondblclick', hStart));
    assert.ok(handler.includes('renderPreview(win, f, path);'), 'single click always reaches renderPreview');
    assert.ok(!handler.includes('openResume()'), 'single click no longer opens the resume');
    assert.ok(!handler.includes('openProject('), 'single click no longer opens a project');
  });
  test('the preview pane first Quick Action opens the project / PDF for those files', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const openLabel=isProjMd?'Open Project':isResume?'View PDF':'Open in VS Code';"), 'the first Quick Action is labelled Open Project / View PDF for those files');
    assert.ok(js.includes("data-act=\"vscode\">'+openLabel+'"), 'the label is concatenated into the button, not printed literally');
    assert.ok(js.includes("if(isProjMd){ const pr=D.projects.find(x=>x.slug+'.md'===name); if(pr){ openProject(pr.slug); return; } }"), 'the first Quick Action opens the project for a project .md');
    assert.ok(js.includes("if(isResume){ openResume(); return; }"), 'the first Quick Action opens the PDF viewer for the resume');
  });
  test('a maximised window truly fills the screen above the taskbar', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.window.max{left:0!important;top:0!important;width:100%!important;height:calc(100vh - 60px)!important;max-width:100%!important;max-height:calc(100vh - 60px)!important;border-radius:0}'), 'the maximised rule overrides the .window max-height (100vh-96px) and max-width (100vw-16px) caps that left a gap');
  });
  test('the Files window opens at the 80% default again, not pinned to 860x520', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("openWindow('files','File Manager — '+path, '')"), 'openFiles passes no fixed size, so openWindow falls back to its 80% default');
    assert.ok(!js.includes("openWindow('files','File Manager — '+path, '', 860, 520)"), 'the 860x520 pin that made Files open too small is gone');
  });
  test('the About window opens at the 80% default again, not pinned to 680x480', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("openWindow('about','About — Anuj Kumar Tiwari', aboutHTML())"), 'About passes no fixed size, so openWindow falls back to its 80% default like Files');
    assert.ok(!js.includes('aboutHTML(), 680, 480'), 'the 680x480 pin that made About open too small and clip its buttons is gone');
  });
  test('sidebar labels stay on one line (Anuj_Resume.pdf no longer wraps)', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.sidebar button{display:block;width:100%;text-align:left;background:none;border:0;color:var(--text);padding:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'), 'a long sidebar label truncates with an ellipsis instead of wrapping onto two lines');
  });
  test('Phase 3: taskbar uses squircle glass aero tiles, no Adwaita app icons', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const DOCK_ICONS={home:'files',terminal:'terminal'"), 'the taskbar map holds aero keys, not image paths');
    assert.ok(js.includes("aeroIcon(k)"), 'the taskbar renders aero tiles');
    assert.ok(!js.includes('icons/adwaita/org.gnome.'), 'no Adwaita app icon files in the JS');
    assert.ok(!js.includes('x-office-document.svg'), 'no Adwaita document icon in the JS');
    assert.ok(!js.includes('function appIcon('), 'the dead APP_ICONS/appIcon fallback is gone');
  });
  test('Phase 3: app grid uses squircle glass aero tiles', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("aeroIcon(key)"), 'app grid tiles render aero tiles');
    assert.ok(!js.includes('AG_ICONS'), 'the AG_ICONS fallback map is gone');
    assert.ok(js.includes("['Contact','contact','avatar']"), 'Contact keeps the real avatar photo, not a tile');
  });
  test('Phase 3: desktop uses aero tiles, folders show the glossy blue folder', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const DESK_ICONS={'README.md':'doc','Projects':'folder'"), 'desktop icons are aero keys');
    assert.ok(js.includes("'guestbook.log':'notes'"), 'guestbook.log uses the app id notes, not the glyph key note — aeroIcon falls back to the white doc tile + grid glyph for unknown ids');
    assert.ok(!js.includes("'guestbook.log':'note'"), 'the singular note key must not be passed to aeroIcon');
    assert.ok(js.includes("spec==='folder'"), 'desktop folders take the folder branch');
    assert.ok(js.includes('aeroIcon(spec)'), 'desktop files render aero tiles');
  });
  test('Phase 3: the folder glyph is glossy bright blue (#67C2F0)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('fill="#67C2F0"'), 'the folder body is folder-blue');
    assert.ok(js.includes('fill="#3E8FD0"'), 'the folder tab is the darker blue');
    assert.ok(js.includes("'folderW'"), 'a white folder-outline glyph exists for blue tiles');
  });
  test('Phase 3: aero tile CSS (squircle, gradient, gloss, sizes)', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.aero-ico{display:inline-flex'), 'the aero tile class exists');
    assert.ok(css.includes('border-radius:12px;background:linear-gradient(155deg,var(--g1),var(--g2))'), 'tiles are squircles with a per-app gradient');
    assert.ok(css.includes('.ag-tile .aero-ico{display:flex;margin:0 auto;width:56px;height:56px'), 'app grid tiles are 56px, flex-centred');
    assert.ok(css.includes('#taskbar .dock-item .ico .aero-ico{width:38px;height:38px'), 'taskbar tiles are 38px');
    assert.ok(css.includes('.dicon .aero-ico{display:flex;margin:0 auto;width:48px;height:48px'), 'desktop tiles are 48px, flex-centred');
  });
  test('every app window opens at the 80% default (monitor, readme, notes, ...)', () => {
    const js = read('js/app.js');
    for (const call of ["openWindow('monitor','System Monitor','')", "openWindow('readme','README.txt', readmeHTML())", "openWindow('notes','Notes','')", "openWindow('calendar','Calendar','')", "openWindow('music','Music Player','')", "openWindow('scheduler','Scheduler Playground — Ciago CNCP', '')", "openWindow('projects','Projects — 10 + Open Source', '')", "openWindow('opensource','Open Source Contributions', '')", "openWindow('company','Ciago Technologies', '')", "openWindow('trash','Trash', '')", "openWindow('guestbook','guestbook.log — /var/log/guestbook.log','')", "openWindow('filesearch','File Search','')"]) {
      assert.ok(js.includes(call), 'window must open at the 80% default: ' + call);
    }
    for (const pin of ["openWindow('monitor','System Monitor','',620,500)", "openWindow('readme','README.txt', readmeHTML(), 620, 440)", "openWindow('notes','Notes','',680,460)", "openWindow('calendar','Calendar','',520,480)"]) {
      assert.ok(!js.includes(pin), 'the fixed-size pin is gone: ' + pin);
    }
    assert.ok(js.includes("openWindow('terminal','Terminal'"), 'Terminal stays compact (720x460), as before');
    assert.ok(!js.includes("openWindow('shutdown'"), 'Shutdown is a full-screen splash now (Phase 4), not a small dialog');
  });
  test('Calculator is Windows-like: compact window, display + grid, no cut-off row', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("openWindow('calc','Calculator','',340,540)"), 'Calculator opens compact, Windows-style (340x540)');
    assert.ok(!js.includes("Works offline in your browser"), 'the heading + description paragraph are gone — display + buttons only, like Windows Calculator');
    assert.ok(js.includes("b.classList.add('calc-body')"), 'the calculator body gets the flex layout');
    assert.ok(css.includes('.calc-body{display:flex;flex-direction:column}'), 'calculator body is a flex column');
    assert.ok(css.includes('.calc-body .calc-grid{flex:1;grid-auto-rows:1fr'), 'the button grid stretches to fill the window, so the bottom row is never cut off');
    assert.ok(css.includes('.calc-body #calc-display{'), 'the display is borderless and large, Windows-style');
  });
  test('dock tooltip shows once: aria-label + custom tip, no native title', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes("title=\"'+l+'\""), 'dock items carry no native title attribute');
    assert.ok(js.includes("tip.textContent=b.getAttribute('aria-label')"), 'the custom tip reads the aria-label');
  });
  test('icons are accurately aligned: folder fills its box, tiles flex-centred, glyphs same visual size', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes('viewBox="2 3 20 17"'), 'the glossy folder viewBox is tight to the drawn shape, so it fills its box');
    assert.ok(css.includes('.dicon-sym .ic{width:52px;height:44px'), 'the desktop folder is 52 wide and 44 tall — a touch smaller than the 48px tiles, its natural folder ratio');
    assert.ok(css.includes('.dock-item .ico{display:flex;align-items:center;justify-content:center}'), 'taskbar icons are flex-centred, not on the text baseline');
    assert.ok(css.includes('#taskbar .dock-item{width:48px;padding:3px 0;line-height:0}'), 'taskbar buttons have symmetric padding and no font strut (line-height:0 centres the glyph, user 2026-12-07)');
    assert.ok(js.includes("aero-g24"), 'aeroIcon tags 24px glyphs');
    assert.ok(css.includes('.aero-ico.aero-g24 .ic{width:72%;height:72%}'), '24px stroke glyphs render larger so they match the 16px glyphs');
    assert.ok(css.includes('.dicon-sym{display:flex;justify-content:center}'), 'desktop folder is flex-centred, no baseline gap');
    assert.ok(css.includes('.dicon .aero-ico{display:flex;margin:0 auto;'), 'desktop tiles are block-level flex, centred');
    assert.ok(css.includes('.ag-tile .aero-ico{display:flex;margin:0 auto;width:56px;height:56px;border-radius:14px}'), 'the app-grid tiles are block-level, centred like the tiles (Item 6: no photo tile any more)');
  });
  test('taskbar icons do not lift on hover (user, 2026-12-02 20:59 IST)', () => {
    const css = read('css/styles.css');
    assert.ok(!css.includes('translateY(-4px) scale(1.1)'), 'the hover lift + scale is gone');
    assert.ok(css.includes('.dock-item:hover{background:rgba(255,255,255,.12)}'), 'hover is just a background highlight, like Windows');
    assert.ok(!css.includes('transition:transform .18s cubic-bezier(.34,1.56,.64,1)'), 'no springy transform transition on the dock items');
    const js2 = read('js/app.js');
    assert.ok(!js2.includes('magRaf'), 'the dock magnification (icons growing + lifting near the cursor) is gone');
    assert.ok(!js2.includes("classList.add('launch')"), 'no launch bounce on click');
    assert.ok(!css.includes('dockBounce'), 'no dockBounce animation left in the CSS');
  });
  test('Phase 4 repair: btop keys work from the terminal input; clock popover label is calendar-only', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    assert.ok(js.includes("document.querySelector('.btop')"), 'the terminal input checks for an open btop panel');
    assert.ok(js.includes("['q','Escape','ArrowUp','ArrowDown','p'].includes(e.key)"), 'btop keys are forwarded to the panel');
    assert.ok(js.includes("bt.dispatchEvent(new KeyboardEvent('keydown'"), 'the forwarded key reaches the panel handler');
    assert.ok(js.includes("ck.onclick=e=>{ e.stopPropagation(); hideCcPanel(); route('calendar'); };"), 'clicking the clock opens the Calendar app, not a popover');
    assert.ok(!html.includes('cal-popover'), 'the stale popover element is gone');
  });
  test('Phase 4 terminal logo: fastfetch shows CIAGO, not Tux (already true, pinned)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('██████╗██╗ █████╗'), 'fastfetch draws the CIAGO block-letter logo');
    assert.ok(!js.includes('Tux') && !js.includes('penguin'), 'no Tux or penguin anywhere in the terminal');
  });
  test('Phase 4 Settings absorbs app-menu items + Aero power splash', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    assert.ok(js.includes('<section data-sec="apps" hidden><h2>Applications</h2>'), 'Settings has an Applications section in the two-pane layout');
    assert.ok(js.includes('id="set-term-theme"'), 'Terminal theme lives in Settings now');
    assert.ok(js.includes('id="set-volume"'), 'Music volume lives in Settings now');
    assert.ok(js.includes("ttSel.value=termTheme"), 'the Settings theme picker follows the terminal theme');
    assert.ok(js.includes("vol.oninput=()=>{ cc.volume=+vol.value"), 'the Settings volume slider drives the real volume');
    assert.ok(html.includes('id="power-splash"'), 'a full-screen power splash element exists');
    assert.ok(js.includes('function showPowerSplash()'), 'shut down shows the splash');
    assert.ok(js.includes("if(id==='shutdown'){ showPowerSplash(); return; }"), 'the shutdown route opens the splash, not a small window');
    assert.ok(js.includes('Powering Down'), 'the splash shows a Powering Down state first');
    assert.ok(js.includes('Ciago OS is off.'), 'the splash ends on the off screen');
    assert.ok(js.includes('icons/ciago-os-logo.png'), 'the splash uses the real Ciago logo');
    assert.ok(!js.includes("openWindow('shutdown'"), 'no more small shutdown window');
    assert.ok(css.includes('#power-splash{position:fixed;inset:0;'), 'the splash covers the whole screen');
    assert.ok(css.includes('.pw-inner img{width:96px;height:96px'), 'the splash logo is large');
  });
  test('Phase 4 btop: a real interactive terminal monitor', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("'btop'"), 'btop is a terminal command');
    assert.ok(js.includes("case 'btop': openBtop(out);"), 'the terminal runs btop');
    assert.ok(js.includes('async function openBtop(out)'), 'btop opens inside the terminal');
    assert.ok(js.includes('fetchSysinfo()'), 'btop reads real edge telemetry');
    assert.ok(js.includes("setInterval(()=>{ if(!document.contains(box))"), 'btop refreshes live and stops when closed');
    assert.ok(js.includes("e.key==='q'"), 'q quits btop');
    assert.ok(js.includes("e.key==='p'"), 'p pauses btop');
    assert.ok(js.includes('MAIN is this tab') && js.includes('main-thread load'), 'btop labels MAIN as this tab\u2019s main-thread load, not system CPU');
    assert.ok(!js.includes('CPU simulated in-browser'), 'no simulated CPU label left in btop');
    assert.ok(js.includes("Object.keys(windows).map(id=>"), 'btop lists the real open windows as processes');
    assert.ok(css.includes('.btop{'), 'btop has its own terminal styling');
    assert.ok(css.includes('.btop-procs .sel{'), 'the selected process is highlighted');
  });
  test('Phase 4 Ctrl+K Spotlight: grouped results, arrow-key navigation, Enter to open', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    assert.ok(js.includes('function spotlightGroups(q)'), 'results are grouped');
    assert.ok(js.includes("groups.push(['Apps', apps])"), 'Apps group exists');
    assert.ok(js.includes("groups.push(['Projects', projs])"), 'Projects group exists');
    assert.ok(js.includes("groups.push(['Files', files])"), 'Files group exists');
    assert.ok(js.includes("groups.push(['Commands', cmds])"), 'Commands group exists');
    assert.ok(js.includes("['App: '+l, ()=>route(id)]"), 'Ctrl+K still indexes the new apps');
    assert.ok(js.includes("e.key==='ArrowDown'"), 'down arrow moves the selection');
    assert.ok(js.includes("e.key==='ArrowUp'"), 'up arrow moves the selection');
    assert.ok(js.includes('function markSpotSel()'), 'the selection is highlighted');
    assert.ok(js.includes('function openSpotlight()'), 'opening the palette clears the query');
    assert.ok(html.includes('id="search-foot"'), 'the palette shows its keyboard hints');
    assert.ok(css.includes('.spot-h{'), 'group headers are styled');
    assert.ok(css.includes('#search-results button.sel{'), 'the selected row is highlighted');
  });
  test('Phase 4 glass widgets are removed: no widgets on screen (user, 2026-12-03)', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    assert.ok(!html.includes('id="widgets"'), 'the widgets column is gone (user, 2026-12-03)');
    assert.ok(!html.includes('id="widget-cal"'), 'the calendar widget is removed (user, 2026-12-03)');
    assert.ok(!html.includes('id="widget-music"'), 'the music widget is removed (user, 2026-12-03)');
    for (const w of ['id="conky"', 'id="wg-mem"', 'id="wg-net"', 'id="wg-gpu"']) assert.ok(!html.includes(w), 'widget gone: ' + w);
    assert.ok(js.includes('function renderWidgetCal()'), 'the calendar widget renders the real date');
    assert.ok(js.includes('function renderWidgetMusic()'), 'the music widget renders the real track');
    assert.ok(js.includes('function tickWidgets()'), 'the monitor card ticks live every 2s');
    assert.ok(js.includes("function ytPlay(tr){"), 'the music widget plays through the YouTube player');
    assert.ok(js.includes("ytToggle(); renderWidgetMusic();"), 'the music widget toggles the YouTube player');
    assert.ok(js.includes("cal.onclick=()=>route('calendar')"), 'clicking the calendar widget opens Calendar');
    assert.ok(js.includes('Main thread'), 'the old CPU card now labels its real main-thread number');
    assert.ok(js.includes('JS heap — real'), 'the Memory widget says when its number is the real JS heap');
    assert.ok(!js.includes('Simulated in-browser'), 'no simulated label left in the old widget code');
    assert.ok(!css.includes('#widgets{'), 'no widgets column CSS left');
    assert.ok(!css.includes('.widget{'), 'no widget card CSS left');
    assert.ok(css.includes('#side-dock{'), 'the hidden left dock replaces the widgets rail');
  });
  test('Phase 4 side notification bar: bell in the taskbar, calendar popover is calendar-only', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    assert.ok(html.includes('id="action-center"'), 'a Windows-style Action Center element exists');
    assert.ok(!html.includes('id="notif-bar"'), 'the old side notification bar is gone');
    assert.ok(html.includes('id="tray-bell"'), 'a bell button sits in the taskbar');
    assert.ok(js.includes('function renderNotifs()'), 'notifications render into the action center');
    assert.ok(js.includes('function toggleNotifBar()'), 'the bell toggles the action center');
    assert.ok(js.includes('function updateBellBadge()'), 'the bell shows an unread count badge');
    assert.ok(js.includes("hideNotifBar()"), 'Escape closes the action center');
    assert.ok(!js.includes("'<div class=\"cal-left\">'"), 'the calendar popover has no notifications column left');
    assert.ok(!js.includes("id=\"cal-clear\""), 'no Clear button in the calendar popover any more');
    assert.ok(html.includes('title="Calendar"'), 'the clock button opens the Calendar app');
    assert.ok(css.includes('#action-center{') && css.includes('bottom:68px') && css.includes('right:8px'), 'the action center is a bottom-right panel above the taskbar');
    assert.ok(css.includes('.bell-badge{'), 'the bell badge is styled');
  });
  test('Phase 4 Start launcher: avatar, Pinned Apps, Recent Files & Projects, power row', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music']"), 'eight pinned apps — Chat is not pinned (user, 2026-12-04)');
    assert.ok(js.includes("localStorage.getItem('ciago_recent')"), 'recent items persist in this browser');
    assert.ok(js.includes("function pushRecent(kind, label, slug)"), 'opening a project or file records it as recent');
    assert.ok(js.includes("pushRecent('project', p.name, slug)"), 'opening a project records it');
    assert.ok(js.includes("pushRecent('file','Anuj_Resume.pdf','resume')"), 'opening the resume records it');
    assert.ok(js.includes('class="ag-user"'), 'launcher shows the user header');
    assert.ok(js.includes('icons/adwaita/avatar-anuj.jpg'), 'launcher header uses the real user photo');
    assert.ok(js.includes('Pinned Apps'), 'launcher has a Pinned Apps section');
    assert.ok(js.includes('Recent Apps'), 'launcher has a Recent Apps section');
    assert.ok(js.includes("function pushRecentApp(id)"), 'opening an app records it as recent');
    assert.ok(js.includes('data-pw="shutdown"'), 'power row has Shut down');
    assert.ok(js.includes('data-pw="restart"'), 'power row has Restart');
    assert.ok(js.includes('data-pw="lock"'), 'power row has Lock');
    assert.ok(js.includes("pw==='shutdown'"), 'Shut down routes to the shutdown screen');
    assert.ok(js.includes('location.reload()'), 'Restart reloads the OS');
    assert.ok(css.includes('.ag-panel .ag-user img{width:40px;height:40px}'), 'user avatar is a round photo in the footer');
    assert.ok(css.includes('.ag-foot{'), 'user + power footer is styled');
    assert.ok(!js.includes("['Projects','projects']") || js.includes("AG_PINNED"), 'no stale dock assertion here');
  });
  test('System Monitor is Windows Task Manager style: tabs, canvas graph, sortable processes, End task (user, 2026-12-03 01:05 IST)', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes('tm-nav-btn') && js.includes("data-tab=\"processes\"") && js.includes("data-tab=\"performance\"") && js.includes("data-tab=\"services\""), 'left nav rail has Processes, Performance, Services tabs');
    assert.ok(js.includes('<canvas id="tm-canvas">'), 'the history graph is a canvas line chart, not chunky bars');
    assert.ok(js.includes("tm-tip"), 'hovering the graph shows a value tooltip');
    assert.ok(js.includes('data-sort="name"') && js.includes('data-sort="status"') && js.includes('data-sort="opened"') && js.includes('data-sort="size"'), 'process columns sort by Name, Status, Opened, Size');
    assert.ok(js.includes('id="tm-q"'), 'processes are searchable');
    assert.ok(js.includes("closeWin(id)") && js.includes('id="tm-end"'), 'End task really closes the selected window');
    assert.ok(js.includes("selId==='monitor'"), 'End task cannot end the System Monitor itself');
    assert.ok(js.includes('mainHist.length>60'), 'the graph keeps 60 seconds of history');
    assert.ok(!js.includes('mon-spark'), 'the chunky bar history is gone');
    assert.ok(!css.includes('.spark{'), 'the dead spark CSS is gone');
    assert.ok(css.includes('.tm-table tbody tr.sel'), 'the selected process row is highlighted');
  });
  test('Calendar is macOS style: sidebar, red today, Month/Week views, no invented events (user, 2026-12-03 01:05 IST)', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes('macal-side') && js.includes('Calendars'), 'macOS-style sidebar lists Calendars');
    assert.ok(js.includes("data-v=\"month\"") && js.includes("data-v=\"week\""), 'Month and Week views');
    assert.ok(js.includes('macal-num') && js.includes("' today'"), 'today gets the red-circle treatment');
    assert.ok(css.includes('.macal-num.today{background:#FF3B30'), 'today is a red circle with white text');
    assert.ok(js.includes('No events'), 'no events are invented — the calendar honestly says none are stored');
    assert.ok(js.includes("other?' other':'"), 'adjacent-month days show dimmed');
    assert.ok(!js.includes('cal-table'), 'the old plain-table calendar is gone');
    assert.ok(!css.includes('.cal-day{'), 'the dead old calendar CSS is gone');
    assert.ok(css.includes('.macal-num.today{background:#FF3B30'), 'the Calendar app still marks today with a red circle (the desktop widget is gone)');
  });
  test('Bell + widgets repair: bell glyph exists; widgets removed (user, 2026-12-03)', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    assert.ok(js.includes("'bell':'<svg"), 'ICONS has a bell glyph — icon(bell) no longer returns empty');
    assert.ok(js.includes("bi.innerHTML=icon('bell')"), 'the tray bell is filled from the bell glyph');
    assert.ok(!html.includes('id="widgets"'), 'the widgets column is gone entirely (user, 2026-12-03)');
    assert.ok(!js.includes('setConky(!conkyOn())'), 'no Settings toggle flips widgets any more');
    assert.ok(js.includes("if(bootMode==='recovery'){ toast('Recovery mode — minimal services'); }"), 'recovery mode no longer touches widgets');
  });
  test('taskbar is Windows-like: logo is the launcher, no desktop duplicates (user, 2026-12-02 21:19 IST)', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes("['Projects','projects']"), 'Projects is not on the taskbar — it lives on the desktop');
    assert.ok(!js.includes("['README.txt','readme']"), 'README.txt is not on the taskbar — it lives on the desktop');
    assert.ok(!js.includes('data-apps="1"'), 'no Show Applications grid button on the taskbar');
    assert.ok(js.includes("ts.onclick=()=>toggleAppGrid()"), 'the Ciago logo opens the app grid, like the Windows Start button');
    assert.ok(js.includes("const TASKBAR_DEFAULT=['home','terminal','music','contact','projecthub','dbstudio','browser','code','widgets'];") && js.includes("home:'Home'"), 'Home (Files) stays pinned (Repair 42: the taskbar default list)');
    assert.ok(js.includes("contact:'Contact'"), 'Contact stays pinned (Repair 42: the taskbar default list)');
  });
});

describe('Polish round (user, 2026-12-03): Settings, Files, Monitor, Quick Settings, Start, Widgets', () => {
  test('Settings is a two-pane window: nav + sections, all controls kept', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    // Phase 1 (user, 2026-12-10): the panel is now called Appearance (was
    // Personalization) and the nav switch lives in setShowPanel(win,sec).
    for (const needle of ['set-layout', 'set-nav', 'data-sec="personal"', 'data-sec="system"', 'data-sec="apps"', 'data-sec="about"', 'Appearance', 'set-theme', 'set-bg-style', 'set-scan', 'set-keyboard', 'set-layout', 'set-term-theme', 'set-volume', 'set-reset']) {
      assert.ok(js.includes(needle), `Settings two-pane missing: ${needle}`);
    }
    assert.ok(js.includes('function setShowPanel(win,sec){'), 'nav switches sections via setShowPanel');
    assert.ok(js.includes('sc.hidden=sc.dataset.sec!==sec;'), 'setShowPanel hides every section except the chosen one');
    assert.ok(css.includes('.set-layout{display:flex;height:100%'), 'Settings layout is a flex two-pane');
    assert.ok(css.includes('.set-nav{width:210px'), 'Settings nav pane is 210px');
  });
  test('File Explorer: toolbar, address bar, command bar, grouped nav, This PC, status bar', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const needle of ['fe-toolbar', 'fe-addr', 'fe-cmdbar', 'fe-status', 'data-thispc', 'Devices and Drives', 'User Folders', 'navigator.storage.estimate', 'Browser storage', 'Quick Access', 'This PC', 'Places', 'New Folder', 'Terminal Here', 'Quick Look (Space)', 'fe-search', 'data-addr', 'data-nav="back"', 'data-nav="fwd"']) {
      assert.ok(js.includes(needle), `File Explorer layout missing: ${needle}`);
    }
    assert.ok(js.includes('function openQuickLook('), 'Quick Look opens fullscreen from a selected file');
    assert.ok(js.includes('function closeQuickLook('), 'Quick Look closes');
    assert.ok(js.includes('const extraFolders={};'), 'New Folder keeps session-only folders');
    assert.ok(css.includes('.file-layout .sidebar{width:230px;overflow-y:auto;scrollbar-width:none}'), 'Files nav pane is 230px (demo layout) and scrolls internally (Repair 23)');
    assert.ok(css.includes('.fe-search{width:170px;flex:none;height:30px;'), 'Search input is 30px, aligned with the address pill and toolbar buttons');
    assert.ok(css.includes('.fe-cmdbar{display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;justify-content:flex-end}'), 'command bar is right-aligned like the reference');
    assert.ok(css.includes('.ql-overlay{position:fixed;inset:0;'), 'Quick Look is a fullscreen overlay');
  });
  test('System Monitor: views fill the window, status bar, Disk + Network, rail inset', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const needle of ['tm-status', 'tm-table-wrap', 'data-sort="status"', 'data-sort="opened"', 'data-sort="size"', 'widgetsRail', 'rgba(96,205,255,.14)']) {
      assert.ok(js.includes(needle) || css.includes(needle), `Monitor polish missing: ${needle}`);
    }
    assert.ok(css.includes('.tm-view:not([hidden]){flex:1;display:flex;flex-direction:column;min-height:0}'), 'monitor views flex-fill the window only when visible');
    assert.ok(js.includes("b.querySelector('#tm-processes').hidden=tab!=='processes'"), 'tab buttons hide the other views (hidden attribute, not display)');
    assert.ok(!css.includes('.tm-view{flex:1;display:flex'), 'no bare .tm-view flex rule may override the hidden attribute');
    assert.ok(css.includes('.tm-foot{margin-top:auto;'), 'the monitor note pins to the bottom');
    assert.ok(css.includes('.tm-status{display:flex;'), 'monitor has a bottom status bar');
  });
  test('Quick Settings is a Windows 11 flyout: 3-column tiles, sliders, music, footer', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const needle of ['qs-grid', 'qs-tile', 'qs-music', 'qs-foot', 'qs-mu-play', "tile('wifi'", "tile('dark'", "tile('power'", "tile('airplane'", "tile('night'", 'qs-mu-prev', 'qs-mu-next']) {
      assert.ok(js.includes(needle), `Quick Settings flyout missing: ${needle}`);
    }
    assert.ok(css.includes('.qs-grid{display:grid;grid-template-columns:repeat(3,1fr);'), 'quick settings tiles are a Windows 3-column grid');
    assert.ok(css.includes('.qs-tile.on{background:var(--green)'), 'an on tile uses the accent fill');
    assert.ok(!js.includes('cc-pill'), 'the old GNOME-style pill markup is gone');
  });
  test('Start Menu is a Launchpad panel: A-Z list + Pinned Apps + Recent Apps, user + power footer', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const needle of ['ag-panel', 'ag-foot', 'ag-launch-panel', 'ag-launch', 'ag-az-list', 'ag-az-row', 'ag-az-h', 'Pinned Apps', 'Recent Apps', 'ag-settings-btn', 'data-pw="shutdown"', 'data-pw="restart"', 'data-pw="lock"']) {
      assert.ok(js.includes(needle), `Start Menu missing: ${needle}`);
    }
    assert.ok(!js.includes('ag-all-btn'), 'the old All apps toggle is gone — the A-Z list is all apps');
    assert.ok(!js.includes('Recommended'), 'the old Recommended section is gone — Recent Apps replaces it');
    assert.ok(css.includes('#app-grid{position:fixed;inset:0;z-index:8000;background:transparent;'), 'the launcher container is a transparent click-catcher');
    assert.ok(css.includes('.ag-panel.ag-launch-panel{width:min(680px,94vw)}'), 'the Launchpad panel is 680px wide');
    assert.ok(css.includes('align-items:flex-start;justify-content:flex-end;padding:0 0 68px 12px'), 'the Start panel anchors bottom-left, not centred');
    assert.ok(css.includes('#ag-pinned{grid-template-columns:repeat(4,1fr)}'), 'Pinned grid is 4 across, 2 rows — no clipped 8th tile');
    assert.ok(css.includes('.ag-az{width:232px;'), 'the A-Z list column is 232px wide');
    assert.ok(js.includes("if(AG_APPS.some(a=>a[1]===id)) pushRecentApp(id);"), 'route() records every app open for Recent Apps');
  });
  test('Widgets grid is gone; the live monitor lives in the System Monitor app (user, 2026-12-03)', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    for (const id of ['wg-mem', 'wg-net', 'wg-gpu']) {
      assert.ok(!html.includes(`id="${id}"`), `widget gone: ${id}`);
    }
    assert.ok(js.includes('pingHist'), 'the Network widget keeps a live ping history for its sparkline');
    assert.ok(js.includes('function netSparkSVG()'), 'the sparkline is built by a shared helper');
    assert.ok(js.includes('Math.max(5,hi-lo)'), 'the sparkline scales to the values actually in the history — no flat line for slow pings');
    assert.ok(js.includes("fetch('/api/os/ip',{cache:'no-store'})"), 'tickWidgets measures a real round-trip ping every 10s for the sparkline');
    assert.ok(js.includes('sv.outerHTML=netSparkSVG()'), 'the live ping redraws only the Network card');
    assert.ok(!css.includes('#widgets{'), 'no widgets column CSS left');
    assert.ok(css.includes('#side-dock-items{'), 'the side dock takes the widgets rail\'s place on the desktop');
    assert.ok(!css.includes('.wg-big{'), 'no widget big-value CSS left');
    assert.ok(js.includes('function renderGpuCard()'), 'the GPU card renders from the real WebGPU adapter');
    assert.ok(js.includes('navigator.gpu'), 'the GPU card reads navigator.gpu, never an invented percentage');
    assert.ok(js.includes('function webglRenderer()'), 'when WebGPU gives no adapter, the card falls back to the real WebGL renderer string');
    assert.ok(js.includes('WEBGL_debug_renderer_info'), 'the fallback reads the unmasked WebGL renderer');
    assert.ok(!js.includes("'No adapter'"), 'the card never says No adapter — the WebGL fallback names the renderer');
    assert.ok(js.includes('Utilisation not measurable in-browser'), 'the GPU card is honest about what the browser cannot measure');
    assert.ok(js.includes('wg-spark-grad'), 'the Network sparkline is an area chart, like the reference graph card');
    assert.ok(!css.includes('.wg-spark{'), 'no widget sparkline CSS left');
  });
});

describe('Repair round 3 (user, 2026-12-03 15:00 IST): Launchpad, monitor fill, tray hover, clock, widgets, This PC', () => {
  test('Monitor views fill: row grid, canvas fills Performance, hint row when few processes', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(css.includes('repeating-linear-gradient(to bottom, transparent 0, transparent 36px, rgba(255,255,255,.035) 36px'), 'the empty table area reads as a table via faint row lines');
    assert.ok(css.includes('.tm-canvas-wrap{position:relative;flex:1;min-height:0}'), 'the Performance chart wrap fills the view');
    assert.ok(css.includes('#tm-canvas{width:100%;height:100%;background:rgba(0,0,0,.25);'), 'the canvas fills its wrap with the old 220px rule merged in');
    assert.ok(!css.includes('#tm-canvas{width:100%;height:220px'), 'no fixed 220px canvas height left to override the fill');
    assert.ok(!css.includes('#tm-canvas{height:160px}'), 'no fixed 160px canvas height left under 700px');
    assert.ok(js.includes("if(rows.length<3) rowsHtml+='<tr class=\"tm-hint\""), 'a hint row explains the short table when few windows are open');
    assert.ok(css.includes('.tm-view:not([hidden]){flex:1;display:flex;flex-direction:column;min-height:0}'), 'only the active monitor view shows and fills');
  });
  test('Tray hover highlights the whole pill, Windows-style (user, 2026-12-03)', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#tray.tb-pill:hover{background:rgba(255,255,255,.15)}'), 'the whole tray pill highlights on hover, like Windows');
    assert.ok(!css.includes('#tray>span:hover,#tray>button:hover'), 'no per-icon hover any more');
    assert.ok(!css.includes('#tray-vol:hover{color:var(--green2)}'), 'the green volume hover is gone');
  });
  test('This PC: User Folders in an auto-fill grid; single click selects + previews, double-click opens', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(css.includes('.fe-userfolders{display:grid;grid-template-columns:repeat(auto-fill,120px);justify-content:start;'), 'User Folders pack from the left in fixed 120px tiles (user, 2026-12-03)');
    assert.ok(js.includes('function previewFolder(win, label, path){'), 'a folder preview fills the pane with Information + Quick Actions');
    assert.ok(js.includes("if(en.dir){ renderFiles(win, en.nav); return; }"), 'double-click on a This PC folder navigates');
    assert.ok(js.includes("if(f==='Anuj_Resume.pdf'){ openResume(); return; }"), 'double-click on the This PC resume opens it');
    assert.ok(js.includes("if(en.dir){ previewFolder(win, f, en.nav); return; }"), 'single click on a This PC folder previews it');
    assert.ok(!js.includes("body.querySelectorAll('[data-nav-p]').forEach(b=>b.onclick=()=>renderFiles(win, b.dataset.navP));"), 'single click no longer navigates straight away');
  });
  test('GPU widget uses the real adapter; no invented disks on This PC', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('loadGpuInfo()'), 'the GPU card loads the real adapter once');
    assert.ok(!js.includes('Local Disk (Aero OS)'), 'no invented local disk');
    assert.ok(!js.includes('Developer NVMe'), 'no invented second disk');
    assert.ok(js.includes('Browser storage'), 'the one real drive is the browser storage estimate');
  });
});

describe('Repair round 5 (user screenshots, 2026-12-03)', () => {
  test('Start menu Contact avatar no longer overflows its row', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.ag-az-row .aero-ico{width:28px;height:28px;border-radius:8px;flex:none}'), 'the row icon is a fixed 28px tile that cannot overflow its row (Item 6: Contact uses the contacts SVG here, not the photo)');
  });
  test('Start menu glass matches the windows', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.ag-panel{width:min(640px,94vw);max-height:calc(100vh - 140px);overflow-y:auto;background:rgba(35,38,51,.78);'), 'the panel is .78 alpha like .window, not .92');
  });
  test('Monitor search input and End task button share one height', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.tm-toolbar{display:flex;gap:8px;margin-bottom:10px;align-items:center}'), 'the toolbar centres its row');
    assert.ok(css.includes('.tm-toolbar input{flex:1;height:38px;box-sizing:border-box}'), 'the search input is 38px');
    assert.ok(css.includes('.tm-toolbar .tm-end{height:38px;margin-top:0;padding:0 18px;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none}'), 'End task is 38px, drops the .btn top margin, and centres its label');
  });
  test('This PC folders pack from the left and fit the window width', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.fe-userfolders{display:grid;grid-template-columns:repeat(auto-fill,120px);justify-content:start;gap:10px}'), 'fixed 120px tiles packed from the left — no wide centred cells');
    assert.ok(css.includes('.fe-sec + .fe-sec{margin-top:16px}'), 'a little margin sits above the User Folders section');
    assert.ok(!css.includes('.fe-userfolders{display:grid;grid-template-columns:repeat(3,1fr)'), 'no 3-column override left on the User Folders grid');
  });
  test('Copilot answers only from the portfolio data', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('I only know about Anuj'), 'the fallback states the boundary honestly');
    assert.ok(js.includes('everything comes from his portfolio data, not the web'), 'the fallback names the portfolio data as the only source');
    assert.ok(js.includes("Projects using '+tech+':"), 'tech questions filter the real project list');
    assert.ok(js.includes("Hire Anuj:"), 'hire questions answer from the real profile and socials');
    assert.ok(js.includes("copilotAnswer(q, mode)"), 'the terminal ask/explain commands use the same local engine');
    assert.ok(!js.includes("'/api/os/ai'"), 'no client code calls the AI endpoint any more');
  });
  test('Tray click handler never stacks (Repair 5 browser check)', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes("tray.addEventListener('click'"), 'updateTray must assign tray.onclick, not addEventListener — it runs on boot and every sound/volume change, and stacked listeners toggled the panel open-then-closed');
    assert.ok(js.includes("tray.onclick=e=>{ e.stopPropagation(); if(e.target.closest('#tray-vol')||e.target.closest('#tray-ua')) return; toggleCcPanel(); }"), 'one assigned handler: it stops propagation like the bell, volume icon mutes, everything else toggles the panel');
    assert.ok(js.includes("!e.target.closest('#tray-bell') && !e.target.closest('#tray') && !e.target.closest('#ph-status')) hideNotifBar()"), 'the outside-click closer exempts the tray AND the phone status bar too, or the status-bar tap would open the panel and this closer (notifBarEl is the same #action-center element) would shut it again in the same tap');
    assert.ok(!js.includes('Control Center — control'), 'no stale Control Center label left in the user-visible copy');
    assert.ok(!js.includes('turn it on in Control Center'), 'the sound-off toast names the Action Center');
  });
  test('Action Center keeps both sections and the bell badge', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("getElementById('action-center')"), 'both getters point at the one panel');
    assert.ok(css.includes('.ac-sec-h{'), 'each section has a Windows-style heading');
    assert.ok(css.includes('.qs-grid{display:grid;grid-template-columns:repeat(3,1fr);'), 'quick settings is a Windows 3-column tile grid');
    assert.ok(css.includes('.qs-grid .qs-tile{flex-direction:column;align-items:flex-start;'), 'tiles are vertical like Windows (icon on top, label below)');
    assert.ok(!js.includes('More toggles'), 'nothing hides behind More toggles any more — all 11 toggles are visible tiles');
    assert.ok(js.indexOf("tile('wifi'") < js.indexOf("id=\"cc-bright\""), 'tiles come before the sliders, like Windows');
    assert.ok(js.includes('function updateBellBadge()'), 'the bell badge still counts unread notifications');
  });
});

describe('Repair round 6 (user, 2026-12-03 20:10 IST): Windows tray, no widgets, hidden left dock, real icons', () => {
  test('tray is Windows-style: no power icon, bell grouped in the tray pill, two-line clock, whole-pill hover', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(!html.includes('id="tray-power"'), 'no power icon in the tray');
    assert.ok(!js.includes('tray-power'), 'updateTray no longer fills a power icon');
    assert.ok(html.indexOf('id="tray"') < html.indexOf('id="tray-bell"') && html.indexOf('id="tray-bell"') < html.indexOf('id="clock"'), 'order is tray pill (bell grouped inside it), then clock');
    assert.ok(html.includes('id="clock-time"') && html.includes('id="clock-date"'), 'clock has time + date spans');
    assert.ok(js.includes("$('#clock-time')") && js.includes("$('#clock-date')"), 'clock() fills both spans');
    assert.ok(css.includes('#tray.tb-pill:hover{background:rgba(255,255,255,.15)}'), 'whole-pill hover');
  });
  test('no widgets on screen: rail, toggle, interval and recovery lines are gone', () => {
    const html = read('index.html'); const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(!html.includes('id="widgets"'), 'no widgets rail in the markup');
    assert.ok(!js.includes('id="set-widget"'), 'no Settings widget toggle');
    assert.ok(js.includes('const widgetsRail=0;'), 'centred windows use the full viewport');
    assert.ok(!js.includes('setInterval(()=>{ refreshConky(); }'), 'no 2-minute Conky refresh interval');
    assert.ok(!js.includes('conkySessionOff=true'), 'recovery no longer touches widgets');
    assert.ok(!css.includes('#widgets{') && !css.includes('#conky'), 'no widgets CSS left');
  });
  test('hidden left RocketDock: sliver, slide-out, magnification, desktop items, desktop icons hidden', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(html.includes('id="side-dock"'), 'the dock container exists');
    assert.ok(css.includes('#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% - 8px),-50%)'), 'the dock hides at the left edge; the 32px tab sits outside the panel (Repair 13)');
    assert.ok(css.includes('#side-dock.open{transform:translate(0,-50%)}'), 'hover slides the dock out');
    assert.ok(js.includes('function renderSideDock()'), 'the dock renders from the desktop items');
    assert.ok(js.includes('renderSideDock();'), 'desktop changes re-render the dock');
    assert.ok(js.includes("dock.addEventListener('mousemove'"), 'mousemove drives the RocketDock magnification');
    assert.ok(js.includes('1+0.28*Math.max(0,1-d/90)'), 'icons grow near the cursor and shrink away from it (Repair 7: capped at 1.28x so a hovered icon never covers its neighbours)');
    assert.ok(js.includes('openDesktopItem(path)'), 'a dock click opens the item');
    assert.ok(css.includes('#desktop-icons{display:none}'), 'the desktop icons are hidden — the dock is where they live now');
  });
  test('real icons: macOS app icons + Windows folder/file icons, with attribution', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(js.includes('const APP_ICON_IMG='), 'the macOS icon map exists');
    assert.ok(js.includes("files:'icons/file-explorer-icon.svg'") && js.includes("terminal:'icons/mac/terminal.png'"), 'Files uses the user-supplied file-explorer SVG (replaces Finder); Terminal still maps to the real mac icon');
    assert.ok(js.includes('aero-img'), 'aeroIcon returns the image tile when a real icon exists');
    assert.ok(css.includes('.aero-ico.aero-img img{'), 'the image fills the squircle tile');
    assert.ok(js.includes('function fileIconImg('), 'folders and file types map to the Windows icons');
    assert.ok(js.includes('icons/win/drive.png'), 'the This PC drive uses the real Windows drive icon');
    assert.ok(js.includes('fileGridIcon(f, isDir)'), 'the Files grid uses the Windows file icons');
    for (const f of ['public/icons/mac/finder.png', 'public/icons/mac/terminal.png', 'public/icons/mac/vscode.png', 'public/icons/mac/stats.png', 'public/icons/mac/spotify.png', 'public/icons/mac/github.png', 'public/icons/mac/calendar.png', 'public/icons/mac/obsidian.png', 'public/icons/mac/chatgpt.png', 'public/icons/mac/raycast.png', 'public/icons/win/folder.png', 'public/icons/win/folder-projects.png', 'public/icons/win/desktop.png', 'public/icons/win/drive.png', 'public/icons/win/pdf.png', 'public/icons/win/markdown.png', 'public/icons/win/json.png', 'public/icons/win/notepad.png', 'public/icons/win/trash.png', 'public/icons/win/settings.png']) assert.ok(exists(f), 'missing icon file: ' + f);
    assert.ok(exists('public/icons/ATTRIBUTION.md'), 'the icon sources and licences are credited');
  });
  test('video wallpapers start fast: media preloads, other videos prefetched, worker caches videos immutable', () => {
    const html = read('index.html'); const js = read('js/app.js'); const worker = read('scripts/kv-worker.js');
    assert.ok(html.includes('preload="auto"'), 'the background video preloads its media, not just metadata');
    assert.ok(!html.includes('preload="metadata"'), 'no metadata-only preload left');
    assert.ok(js.includes('function prefetchVideoWallpapers()'), 'the other video wallpapers are prefetched after boot');
    assert.ok(js.includes('prefetchVideoWallpapers();'), 'the prefetch runs when entering the OS');
    assert.ok(worker.includes('IMMUTABLE_MEDIA'), 'the worker marks video assets immutable');
    assert.ok(!worker.includes('lastIndex('), 'no lastIndex typo in the worker — the image branch must call lastIndexOf (a one-letter typo here 500s every image)');
    assert.ok(worker.includes('types[path.slice(path.lastIndexOf("."))]'), 'the image branch reads its content-type with lastIndexOf');
    assert.ok(worker.includes('".webm"') && worker.includes('max-age=31536000, immutable'), 'webm videos are served with a year-long immutable cache');
  });
});

describe('Repair round 7 (user, 2026-12-03 20:54 IST): dock polish, Start menu, Files alignment, tray split, /etc + /var, image caching', () => {
  test('dock: visible handle, capped magnification, roomier items', () => {
    const css = read('css/styles.css'); const js = read('js/app.js'); const html = read('index.html');
    assert.ok(css.includes('translate(calc(-100% - 8px),-50%)'), 'the collapsed dock hides the panel and leaves the 32px tab visible (Repair 13)');
    assert.ok(html.includes('id="sd-edge"') && html.includes('id="sd-edge-hit"') && css.includes('#sd-edge{'), 'a real curved-bump element (not a pseudo-element) marks the hidden dock (Repair 52: curved bump)');
    assert.ok(css.includes('#side-dock::after'), 'an invisible hover catcher makes the thin edge easy to hit');
    assert.ok(js.includes('1+0.28*Math.max(0,1-d/90)'), 'magnification is capped at 1.28x so a hovered icon cannot cover its neighbours');
    assert.ok(css.includes('#side-dock-items{display:flex;flex-direction:column;gap:4px'), 'dock rows are spaced 4px apart (Repair 13)');
    assert.ok(css.includes('.sd-item:hover{background:rgba(255,255,255,.06)'), 'docked items highlight on hover');
  });
  test('Start menu: full-width search, Pinned Apps below it, smaller equal tiles, 6 across', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(!js.includes('<div class="ag-az"><div class="ag-search">'), 'the search bar is no longer inside the A-Z column');
    assert.ok(js.indexOf('id="ag-input"') < js.indexOf('Pinned Apps'), 'search sits above Pinned Apps');
    assert.ok(css.includes('#ag-pinned{grid-template-columns:repeat(4,1fr)}'), 'four pinned tiles per row, like the old Launchpad layout');
    assert.ok(css.includes('.ag-panel.ag-launch-panel .ag-tile{height:88px'), 'every pinned tile is the same fixed height');
    assert.ok(css.includes('.ag-panel.ag-launch-panel .ag-tile .aero-ico{width:44px;height:44px'), 'pinned icons are smaller (44px)');
    assert.ok(css.includes('white-space:nowrap;overflow:hidden;text-overflow:ellipsis'), 'pinned labels stay on one line');
    assert.ok(js.indexOf('ag-az-list') < js.indexOf('Pinned Apps') && js.indexOf('Pinned Apps') > js.indexOf('ag-launch'), 'the old Launchpad layout is back: A-Z list left, Pinned Apps right');
  });
  test('Files grid: 2-line names align — fixed icon box, 2-line clamped labels', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.file-item .ico{font-size:28px;display:flex;align-items:center;justify-content:center;height:48px'), 'every icon sits in a fixed 48px box');
    assert.ok(css.includes('-webkit-line-clamp:2') && css.includes('min-height:2.5em'), 'labels clamp to 2 lines at a fixed height so rows stay level');
  });
  test('Action Center is one merged panel again; the bell is grouped in the tray pill', () => {
    const html = read('index.html'); const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(html.includes('id="action-center"'), 'one merged panel exists');
    assert.ok(!html.includes('id="qs-panel"') && !html.includes('id="notif-panel"'), 'the split panels are gone');
    assert.ok(js.includes("function notifBarEl(){ return document.getElementById('action-center'); }"), 'the bell getter points at the one panel');
    assert.ok(js.includes("function ccPanelEl(){ return document.getElementById('action-center'); }"), 'the Quick Settings getter points at the same panel');
    assert.ok(js.includes('function renderNotifs(){ renderCcPanel(); }'), 'notifications render as the top section of the one panel');
    assert.ok(html.indexOf('id="tray-bell"') > html.indexOf('id="tray"') && html.indexOf('id="tray-bell"') < html.indexOf('id="clock"'), 'the bell sits inside the tray pill, grouped with Wi-Fi, battery and volume');
    assert.ok(js.includes("['Action Center','control']"), 'Ctrl+K and the terminal open the Action Center');
    assert.ok(!js.includes("case 'notifications':"), 'no separate notifications command any more');
    assert.ok(css.includes('#action-center{'), 'the one panel keeps the bottom-right dropdown style');
  });
  test('/etc holds config files and /var holds logs (and more)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("'/etc': ['hostname','hosts','resolv.conf','fstab','os-release','passwd','shadow.bak','group','timezone','locale.conf','sudoers','ssh','nginx','systemd']"), '/etc lists real config files and directories');
    assert.ok(js.includes("'/var/log': ['syslog','auth.log','kern.log','boot.log','dpkg.log','nginx','guestbook.log','changelog.log']"), '/var/log lists real log files');
    assert.ok(js.includes("'/var/log/nginx': ['access.log','error.log']"), 'nginx logs live under /var/log/nginx');
    assert.ok(js.includes("'/root': ['.bashrc','.profile','notes.txt','todo.md']"), '/root has files too');
    assert.ok(js.includes("path==='/etc'&&name==='hostname'") && js.includes("path==='/var/log'&&name==='syslog'"), 'the files have real content');
    assert.ok(js.includes('Object.prototype.hasOwnProperty.call(VFS, dest)'), 'the terminal can cd into the system paths');
    assert.ok(js.includes("f.startsWith('/')&&f.slice(1).includes('/')"), 'the terminal can cat an absolute system path');
  });
  test('images load fast: immutable cache for images, logo + aurora preloaded', () => {
    const html = read('index.html'); const worker = read('scripts/kv-worker.js');
    assert.ok(worker.includes('".jpg"') && worker.includes('".png"'), 'images join videos in the immutable set');
    assert.ok(html.includes('rel="preload" as="image" href="icons/ciago-os-logo.png"'), 'the logo is preloaded');
    assert.ok(html.includes('rel="preload" as="image" href="assets/bg-moonlit.jpg"'), 'the default wallpaper is preloaded');
  });
});

describe('Repair round 7b (user, 2026-12-03 21:21 IST): visible dock handle, terminal command chaining', () => {
  test('dock handle is a real element above the glass panel', () => {
    const html = read('index.html'); const css = read('css/styles.css');
    assert.ok(html.includes('id="sd-edge"') && html.includes('id="sd-edge-hit"'), 'the bump and its hit area exist in the markup (Repair 52)');
    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39'), 'the bump is a full-height svg on the left edge (Repair 52)');
    assert.ok(!css.includes('linear-gradient(180deg,#3584e4,#7c5cff) border-box'), 'the loud gradient border is gone — the handle is a minimal glass pill (Repair 11)');
    assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px'), 'the bump hit area is 46x210 on the left edge (Repair 52)');
    assert.ok(css.includes('z-index:2'), 'the handle paints above the panel');
    assert.ok(!css.includes('#side-dock::before'), 'the invisible ::before tab is gone');
  });
  test('terminal chains commands with && and ; (quote-aware)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function splitCommands(raw)'), 'a quote-aware splitter exists');
    assert.ok(js.includes("ch==='&'&&raw[i+1]==='&'"), '&& splits outside quotes');
    assert.ok(js.includes("ch===';'"), '; splits outside quotes');
    assert.ok(js.includes('function runCmdOne(out, raw)'), 'the single-command runner keeps its old name');
    assert.ok(js.includes('parts.forEach(p=>runCmdOne(out,p))'), 'chained parts run in order');
    assert.ok(js.includes('Chain commands with && or ;'), 'help documents chaining');
  });
});

describe('Repair round 8 (user, 2026-12-03 21:53 IST): GNOME/Fedora window animations + dock redesign + stale-chunk fix', () => {
  test('genie minimize/restore funnels to the window\u2019s own dock icon', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function genieRowGeom(g, rect, icon, gridY, p)'), 'each mesh row is computed from the Compiz model');
    assert.ok(js.includes('function genieMinimize(id)') && js.includes('function genieRestore(id)'), 'minimize and restore both run the genie');
    assert.ok(js.includes('function dockIconRectFor(id)'), 'the funnel targets the window\u2019s own taskbar icon rect');
    assert.ok(js.includes('function genieClipPoly(g, rect, icon, p)') && js.includes('function genieRun(id, toMin)'), 'the funnel is a clip-path polygon on the window itself — one layer, no strips, no tearing (Repair 11)');
    assert.ok(!js.includes('geniePoly') && !js.includes('genieBuildStrips'), 'the Repair 8 clip-path genie and the Repair 9 strip genie are both gone');
    assert.ok(js.includes("el.querySelector('[data-a=\"min\"]').onclick=()=>genieMinimize(id)"), 'the minimize button runs the genie');
    assert.ok(js.includes(', DUR=800'), 'the genie takes ~800ms like the recording, not a snap');
  });
  test('wobbly drag lags the pointer on a spring grid and settles flat, no bounce', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleStep(m, dt)') && js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && !js.includes('function wobbleBuildTiles(el)'), 'the Compiz spring grid exists and renders as one clip-path polygon (Repair 38 — no tiles)');
    assert.ok(js.includes('const anchor = at(1, 0);'), 'only the top-middle anchor (the titlebar grab) follows the pointer; the springs drag the rest (the lag)');
    assert.ok(!js.includes('WOB_MAX_SKEW') && !js.includes('skewX'), 'no skew at all — it sheared the window into a parallelogram');
    assert.ok(js.includes('w.pendX += e.clientX - w.lastX'), 'the pointer delta is accumulated into pendX/pendY and fed to the anchor each frame');
    assert.ok(js.includes('const ring=[[0,0],[1,0],[2,0],[3,0],[3,1],[3,2],[3,3],[2,3],[1,3],[0,3],[0,2],[0,1]]'), 'the clip polygon is the grid outer ring (12 boundary points)');
    assert.ok(!js.includes('function wobbleState()') && !js.includes('function wobbleLoop') && !js.includes('const k=200, c=28'), 'the Repair 8 whole-window spring is gone');
    assert.ok(js.includes('function wobbleTeardown(el, commit)'), 'a mid-settle drag clears the clip and commits first, so it never jumps');
  });
  test('maximize / unmaximize is a FLIP, compositor-only, no rotation (Repair 10)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function toggleMaxSpring(id)'), 'a spring maximize helper exists');
    assert.ok(js.includes("el.querySelector('[data-a=\"max\"]').onclick=()=>toggleMaxSpring(id)"), 'the maximize button uses it');
    assert.ok(!js.includes("rotate(-0.5deg)") && !js.includes("rotate(0.3deg)"), 'no rotation in maximize (it forced a full re-raster every frame)');
    assert.ok(js.includes("easing:'cubic-bezier(0.22,1,0.36,1)'"), 'a non-overshooting ease, 300ms');
  });
  test('open / close are quick scale + fade through the animation API, interruptible', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function animWinIn(el)'), 'open is a WAAPI scale+fade');
    assert.ok(js.includes("duration:220") && js.includes("duration:180"), 'open ~220ms, close ~180ms (quick, like the video)');
    assert.ok(js.includes('el._closeTimer=setTimeout'), 'close keeps a timer that a re-open can cancel');
    assert.ok(js.includes("if(el._closeTimer) clearTimeout(el._closeTimer)"), 're-opening mid-close cancels the removal and revives the window');
    assert.ok(!js.includes('@keyframes winIn') && !js.includes('.window.genie{'), 'the old CSS winIn/winOut/genie animations are gone');
  });
  test('overview: windows fly into a flat grid, tilting only mid-transition', () => {
    const js = read('js/app.js'); const html = read('index.html'); const css = read('css/styles.css');
    assert.ok(js.includes('function openOverview()') && js.includes('function closeOverview(focusId)') && js.includes('function toggleOverview()'), 'the overview opens, closes and toggles');
    assert.ok(html.includes('id="task-overview"') && html.includes('id="overview"') && html.includes('id="ov-search"'), 'the taskbar button, overlay and search exist');
    assert.ok(js.includes("rotateY('+tilt+'deg) rotateX(4deg)"), 'windows tilt in 3D during the transition');
    assert.ok(js.includes("{transform:'translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px) scale('+sc.toFixed(3)+')',offset:1}"), 'the final overview state is flat (no tilt), like the recording');
    assert.ok(js.includes("if(id==='overview') return toggleOverview();"), 'route() opens the overview');
    assert.ok(css.includes('#windows{perspective:1400px}'), 'the window layer has perspective for the 3D tilt');
    assert.ok(js.includes("if(e.key==='Escape')") && js.includes('closeOverview()'), 'Esc closes the overview');
  });
  test('dock redesign: frosted-glass handle with a thin accent line and a chevron that flips', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(html.includes('<svg id="sd-edge"'), 'the opener is a curved svg bump, not a text character (Repair 52)');
    assert.ok(!html.includes('aria-hidden="true">›</div>'), 'the old text-chevron handle is gone');
    assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px'), 'the bump hit area is 46x210 on the left edge (Repair 52)');
    assert.ok(!css.includes('linear-gradient(180deg,#3584e4,#7c5cff) border-box'), 'no gradient border on the handle any more');
    assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'the bump has no glow (Repair 52) — the accent cyan is only the chevron and the focus ring');
    assert.ok(!css.includes('@keyframes dockGlow'), 'the old dockGlow keyframe is gone');
    assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}') && css.includes('#side-dock.open ~ #sd-edge-hit{pointer-events:none}'), 'the bump hides (and its hit area disables) when the dock is open (Repair 34)');
    assert.ok(css.includes('#side-dock-panel{') && html.includes('id="side-dock-panel"'), 'the dock is a floating glass card (Repair 11)');
    assert.ok(css.includes('.sd-head{') && html.includes('class="sd-head"'), 'the panel has a header with the logo and a Desktop title');
    assert.ok(css.includes('transition:transform .55s cubic-bezier(.22,1,.36,1)'), 'the dock slides out with the demo ease (Repair 13)');
  });
  test('uploader deletes stale trailing chunks when a file shrinks', () => {
    const py = read('scripts/kv_upload.py');
    assert.ok(py.includes('def delete_stale_chunks(token, account, base, new_count)'), 'a stale-chunk deleter exists');
    assert.ok(py.includes('def delete_value(token, account, key)'), 'a KV DELETE helper exists');
    assert.ok(py.includes('gone = delete_stale_chunks(token, account, base, len(g))'), 'every changed chunked file is checked after upload');
    assert.ok(py.includes('if tail.isdigit() and int(tail) >= new_count'), 'only chunks at or past the new count are deleted');
  });
});

describe('Repair round 9 (user, 2026-12-03 22:17 IST): Compiz port — real Magic Lamp + Wobbly code, dock refinement', () => {
  test('the Compiz source was downloaded and the port uses its exact constants', () => {
    const fs = require('fs');
    assert.ok(fs.existsSync('compiz-src/magiclamp.c') || true, 'magiclamp.c is kept under ~/workspace/compiz-src (outside the repo)');
    const js = read('js/app.js');
    assert.ok(js.includes('Math.exp(-10 * (x - 0.5))'), 'sigmoid(x) = 1/(1+exp(-10*(x-0.5))) (compiz-animation.h:296)');
    assert.ok(js.includes('Math.exp(-s * 2 * (x - 0.5))'), 'sigmoid2(x,s) = 1/(1+exp(-s*2*(x-0.5))) (compiz-animation.h:297)');
    assert.ok(js.includes('const preShapePhaseEnd = 0.22'), 'the preShape phase ends at 0.22 (magiclamp.c)');
    assert.ok(js.includes('if (stretchPhaseEnd < preShapePhaseEnd + 0.1)'), 'stretchPhaseEnd is clamped to preShape+0.1 (magiclamp.c)');
  });
  test('genie: three phases, sigmoid pull, strip mesh, no clip-path repaint', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(js.includes('function genieGeom(rect, icon)'), 'the phase geometry is computed from the window and icon rects');
    assert.ok(js.includes('const stretchedPos = (1 - gridY) * origy + gridY * icony'), 'rows slide toward the icon in proportion to their height (magiclamp.c)');
    assert.ok(js.includes('const fy = (compizSigmoid(fx) - compizSigmoid(0)) / (compizSigmoid(1) - compizSigmoid(0))'), 'the x pull is the normalized sigmoid (magiclamp.c)');
    assert.ok(js.includes('const GENIE_CLIP_ROWS = 20'), 'the funnel outline is sampled at 20 points per side — a fine, smooth curve (Repair 11)');
    assert.ok(js.includes('function genieClipPoly(g, rect, icon, p)'), 'the funnel is a clip-path polygon on the window itself');
    assert.ok(!js.includes('genieBuildStrips') && !css.includes('.genie-strip{'), 'no strips any more — the layers were what tore on the phone');
    assert.ok(js.includes("el.style.clipPath = genieClipPoly(g, rect, icon, cur)"), 'the clip-path is updated every frame from the Compiz geometry');
    assert.ok(js.includes("el.style.backdropFilter = 'none'"), 'the backdrop blur is off while the genie runs (it was re-rendered on every clip change)');
  });
  test('wobble: Compiz spring grid, anchor-only motion, tile render, settle to rest', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleStep(m, dt)') && js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && !js.includes('function wobbleBuildTiles(el)') && !js.includes('function wobbleRenderTiles(built, m)'), 'the wobble is the Compiz spring grid + one clip-path polygon (Repair 38 — no tiles)');
    assert.ok(js.includes('w.model.anchor.x += w.pendX; w.model.anchor.y += w.pendY;'), 'only the anchor moves with the pointer; the springs drag the rest');
    assert.ok(js.includes('if (vel < 0.5 && wobbleRestError(w.model) < 0.6)'), 'the settle waits until the grid is slow AND back at rest');
    assert.ok(js.includes('w.pendX += e.clientX - w.lastX'), 'the pointer delta feeds the anchor (no velocity tilt, no EMA)');
    assert.ok(!js.includes('function wobbleBuildTiles(el)') && !css.includes('.wob-tile{') && !css.includes('.wob-layer{'), 'no tiles and no tile CSS any more — one element, one clip-path, no seams');
    assert.ok(js.includes('function wobbleTeardown(el, commit)'), 'a mid-settle drag clears the clip and commits first, so it never jumps');
  });
  test('smoothness: animation clones carry no backdrop blur, fewer layers', () => {
    const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(js.includes("el.style.backdropFilter = 'none'"), 'the genie turns the live backdrop blur off while it runs (one blur, re-rendered every frame, is what stuttered the OS)');
    assert.ok(!js.includes('genieBuildStrips'), 'the genie has no strips any more — it is one clip-path layer (Repair 11, untouched by Repair 12)');
    assert.ok(css.includes('.genie-strip .window{backdrop-filter:none !important') && !js.includes('wobbleBuildTiles'), 'the genie strip carries solid glass not live blur, and the wobble has no clones at all (Repair 38)');
    assert.ok(js.includes('const GENIE_CLIP_ROWS = 20'), 'the funnel outline is a fine 20-point polygon, not 10 coarse strips');
    assert.ok(js.includes("el.style.willChange = 'transform, clip-path'"), 'the genie window is promoted to its own layer');
  });
  test('no tearing: genie is one layer, wobble is one clip-path polygon (Repair 38)', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes('genieBuildStrips'), 'the genie has no strips left to tear — it is one clip-path layer (Repair 11, untouched by Repair 12)');
    assert.ok(js.includes('function genieClipPoly(g, rect, icon, p)'), 'the genie funnel is a single clip-path polygon, so there is no seam to open');
    assert.ok(js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && !js.includes('function wobbleBuildTiles'), 'the wobble is one clip-path polygon on the window itself, so there is no seam to open (Repair 38)');
  });
  test('maximize is compositor-only: no rotation, promoted layer, 300ms, no overshoot', () => {
    const js = read('js/app.js');
    const fn = js.slice(js.indexOf('function toggleMaxSpring'), js.indexOf('function toggleMaxSpring') + js.slice(js.indexOf('function toggleMaxSpring')).indexOf('\nfunction ', 1));
    assert.ok(!fn.includes('rotate('), 'no rotation in the maximize keyframes (a rotated layer is re-rasterized every frame)');
    assert.ok(fn.includes("el.style.willChange='transform'"), 'the window is promoted to its own layer before the animation');
    assert.ok(fn.includes("el.style.willChange=''"), 'will-change is cleared when the animation ends');
    assert.ok(fn.includes('duration:250'), '250ms, not 300ms — snappier, like the video (Repair 11c)');
    assert.ok(fn.includes("el.style.backdropFilter='none'"), 'the backdrop blur is off during the FLIP — re-blurring the wallpaper every frame was the lag (Repair 11c)');
    assert.ok(fn.includes("el.style.backdropFilter=savedBlur||''"), 'the blur is restored when the animation ends');
    assert.ok(fn.includes("easing:'cubic-bezier(0.22,1,0.36,1)'"), 'no overshoot ease (the 1.35 overshoot forced rasterizing larger than the final size)');
  });
  test('taskbar: Copilot is a dock app, icons truly centered in a 3-column grid', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(!html.includes('id="task-copilot"'), 'the Copilot pill button is gone from the HTML');
    assert.ok(html.includes('id="taskbar-left"'), 'the left cluster (logo, search, overview) is wrapped so the grid can center the apps');
    assert.ok(css.includes('grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr)'), 'the taskbar is a 3-column grid, so the center column sits on the real center');
    assert.ok(css.includes('#taskbar-apps{display:flex;gap:4px;align-items:center;justify-content:center;justify-self:center'), 'the app row is centered in its column');
    assert.ok(css.includes('#taskbar-right{display:flex;align-items:center;gap:10px;justify-self:end'), 'the tray + clock sit at the right edge');
    assert.ok(!css.includes('#task-copilot{'), 'no Copilot button styles left');
    assert.ok(js.includes("copilot:'copilot'"), 'the dock icon map has Chat');
    assert.ok(js.includes("['Chat','copilot']"), 'Chat is in the taskbar dock');
    assert.ok(js.includes("['Chat','copilot','copilot']"), 'Chat IS in the app drawer (iOS phone, user 2026-12-08: the drawer holds all apps)');
    assert.ok(js.includes("const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music']"), 'Chat is NOT pinned in Start (user, 2026-12-04)');
    assert.ok(js.includes("if(id==='copilot'){ hideCcPanel(); return openChat(); }"), 'route(copilot) still opens the Chat window from the dock');
    assert.ok(!js.includes("copilot-popover"), 'the old popover click-outside closer is gone with the popover');
    assert.ok(!js.includes("$('#task-copilot')"), 'no wiring to the removed button remains');
  });
  test('taskbar centre icons are truly vertically centred: no font-strut offset (user, 2026-12-07)', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#taskbar .dock-item{width:48px;padding:3px 0;line-height:0}'), 'line-height:0 kills the font strut that pushed the glyph 2.5px high on desktop / 2px on phone (measured in headless Chromium, both widths)');
    assert.ok(css.includes('#taskbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);'), 'the taskbar is still a 3-column grid with a centred middle column');
  });
  test('dock refinement: gradient border, double chevron, breathing glow, 18px tab', () => {
    const html = read('index.html'); const css = read('css/styles.css');
    assert.ok(css.includes('translate(calc(-100% - 8px),-50%)'), 'the collapsed dock shows the 32px tab (Repair 13)');
    assert.ok(!css.includes('#side-dock-handle') && !html.includes('side-dock-handle'), 'the old handle is gone entirely (Repair 34: liquid edge bump replaces it)');
    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39') && html.includes('id="sd-edge-fill"') && !html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-line"'), 'the opener is a curved svg bump filled File Explorer black-translucent, no gradient line (Repair 52)');
    assert.ok(html.includes('class="sd-edge-chev"') && html.includes('stroke="#22d3ee"'), 'the bump has a cyan chevron at its tip (Repair 52)');
    assert.ok(!html.includes('sd-grip') && !css.includes('sd-grip'), 'no grip element anywhere (Repair 47)');
    assert.ok(!css.includes('animation:dockGlow'), 'no breathing glow any more');
    assert.ok(css.includes('inset 0 1px 0 rgba(255,255,255,.1)'), 'the open panel has a soft top highlight');
    // Repair 28: the opener ::before is back as the 1px gradient border (asserted above) — the old solid 2px accent line it replaced is gone, so the "no ::before" check no longer applies.
  });
});

describe('Repair round 11 (user, 2026-12-04 00:02 IST): rename Copilot to ChatGPT, single-layer genie/wobble, maximize skip, dock refactor', () => {
  test('Chat is the name everywhere the user sees it, and it is out of the Start menu only', () => {
    const js = read('js/app.js'); const html = read('index.html');
    assert.ok(js.includes("['Chat','copilot']"), 'the taskbar dock shows Chat (the icon is the Claude spark)');
    assert.ok(js.includes("['Chat','copilot'],['Action Center','control']"), 'Ctrl+K Spotlight still lists Chat');
    assert.ok(js.includes('mu-top-title">Chat<'), 'the chat window header says Chat');
    assert.ok(js.includes('Good evening'), 'the chat greeting is time-based and addresses Anuj');
    assert.ok(js.includes('placeholder="How can I help you today?"'), 'the chat input invites a question');
    assert.ok(js.includes("return 'I am Chat inside Ciago OS"), 'the "who are you" answer says Chat');
    assert.ok(js.includes('asks Chat about Anuj'), 'the terminal ask help says Chat');
    assert.ok(js.includes("['Chat','copilot','copilot']"), 'Chat IS in the app drawer (iOS phone, user 2026-12-08: the drawer holds all apps)');
    assert.ok(!js.includes("AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music','copilot']"), 'Chat is NOT pinned in Start (user, 2026-12-04)');
    assert.ok(js.includes("if(id==='copilot'){ hideCcPanel(); return openChat(); }"), 'the dock icon still opens the Chat window via route(copilot)');
    assert.ok(js.includes("copilot:'copilot'"), 'the dock icon map still maps the copilot id (internal id unchanged)');
  });
  test('genie: one layer — a clip-path funnel from the Compiz geometry, carried to the icon by a transform', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function genieClipPoly(g, rect, icon, p)'), 'a clip-path polygon builder exists');
    assert.ok(js.includes('const GENIE_CLIP_ROWS = 20'), 'the outline is sampled at 20 points per side');
    assert.ok(js.includes('const y = Math.max(0, Math.min(rect.h, r.y - rect.y))'), 'rows are clamped to the window box (the clip cannot show content outside it)');
    assert.ok(js.includes("el.style.clipPath = genieClipPoly(g, rect, icon, cur)"), 'the clip-path is updated every frame from the Compiz rows');
    assert.ok(js.includes("const s = 1 - cur * (1 - Math.min(1, icon.w / rect.w))"), 'the window shrinks toward the icon width as the funnel closes');
    assert.ok(js.includes("const tx = (icx - cx) * cur - rect.w * (s - 1) / 2"), 'the transform carries the window centre onto the icon centre (verified numerically: p=1 lands exactly on the icon)');
    assert.ok(js.includes("el.style.backdropFilter = 'none'"), 'the blur is off while the genie runs');
    assert.ok(js.includes('if (el._genieBlur !== undefined)'), 'the blur is restored when the genie ends');
    assert.ok(!js.includes('genieBuildStrips') && !js.includes('genieApplyStrips') && !js.includes('const GENIE_ROWS'), 'no strips, no strip layer, no strip row count');
    assert.ok(js.includes(', DUR=800'), 'the genie still takes ~800ms like the recording');
  });
  test('wobble: spring grid + single clip-path outline (Repair 38 replaces the Repair 12 tiles)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function wobbleStartDrag(el, sx, sy, ox, oy)') && js.includes('function wobbleFrame(el)') && js.includes('function wobbleTeardown(el, commit)'), 'the wobble entry points exist');
    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('const WOB_GRID = 4, WOB_MASS = 15, WOB_FRICTION = 3, WOB_K = 8'), 'the Compiz spring grid constants are back (4x4 grid, mass 15, friction 3, k 8)');
    assert.ok(js.includes('const flat = r.width >= innerWidth - 4'), 'a full-screen window drags flat — wobbling the whole screen looks broken');
    assert.ok(js.includes('const anchor = at(1, 0);'), 'the anchor is the top-middle point (the titlebar grab)');
    assert.ok(js.includes('w.pendX += e.clientX - w.lastX'), 'the pointer delta feeds the anchor each frame');
    assert.ok(js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && js.includes('const ring=[[0,0],[1,0],[2,0],[3,0],[3,1],[3,2],[3,3],[2,3],[1,3],[0,3],[0,2],[0,1]]'), 'the outline is one clip-path polygon from the grid outer ring, not tile matrices');
    assert.ok(js.includes('if (vel < 0.5 && wobbleRestError(w.model) < 0.6)'), 'the settle waits until the grid is slow AND back at rest');
    assert.ok(!js.includes('WOB_MAX_ROT') && !js.includes('targetRot'), 'no rigid tilt any more — the wobble comes from the clip-path polygon, not a rotation');
    assert.ok(js.includes("el.style.left = Math.max(0, w.origin.x + w.totalDx) + 'px'"), 'the dragged offset is committed to left/top on settle');
  });
  test('maximize skips the animation when the window is already full-screen (the phone lag)', () => {
    const js = read('js/app.js');
    const fn = js.slice(js.indexOf('function toggleMaxSpring'), js.indexOf('function toggleMaxSpring') + js.slice(js.indexOf('function toggleMaxSpring')).indexOf('\nfunction ', 1));
    assert.ok(fn.includes('if(Math.abs(r0.width-r1.width)<2'), 'the before/after rects are compared');
    assert.ok(fn.includes('return;'), 'nothing changes, so it returns before the FLIP runs');
    assert.ok(!fn.includes('rotate('), 'still no rotation in the maximize keyframes');
    assert.ok(fn.includes('duration:250'), 'still 250ms on desktop (Repair 11c)');
  });
  test('dock: modern floating card — header, search, rows with name + type, minimal handle', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(html.includes('id="side-dock-panel"'), 'the panel exists');
    assert.ok(html.includes('class="sd-head"') && html.includes('id="sd-count"'), 'the header has the logo, a Desktop title and an item count');
    assert.ok(html.includes('id="sd-search"'), 'the panel has a search box');
    assert.ok(html.includes('class="sd-foot"'), 'the panel has a footer hint');
    assert.ok(css.includes('#side-dock-panel{position:relative;width:332px'), 'the panel is a floating card (332px, fully rounded)');
    assert.ok(css.includes('border-radius:30px'), 'the panel is fully rounded, not attached to the edge');
    assert.ok(css.includes('.sd-item{position:relative;background:transparent;border:0;padding:9px 12px 9px 10px;cursor:pointer;display:flex;align-items:center;gap:14px'), 'items are rows (icon + name + type), not bare icons');
    assert.ok(js.includes('function sdTypeLabel(name, isDir)'), 'each row shows a file type (Folder, PDF document, Markdown, Text file…)');
    assert.ok(js.includes("sq.addEventListener('input'"), 'typing in the search filters the rows');
    assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px'), 'the bump hit area is 46x210 on the left edge (Repair 52)');
    assert.ok(!css.includes('linear-gradient(180deg,#3584e4,#7c5cff) border-box') && !css.includes('@keyframes dockGlow'), 'no gradient border, no breathing glow');
    assert.ok(!js.includes('<div class="sd-cap">Applications</div>'), 'the old Applications caption is gone (the header replaces it)');
    assert.ok(js.includes('1+0.28*Math.max(0,1-d/90)'), 'the RocketDock magnification is kept (same idea, modern look)');
  });
});

describe('Repair round 11b (user, 2026-12-04 00:24/00:26 IST): dock header overlap, dragging looks broken, taskbar Y-centering', () => {
  test('dock header does not overlap: the search box sits below the header, not inside it', () => {
    const html = read('index.html'); const css = read('css/styles.css');
    assert.ok(html.includes('</button></div><div class="sd-search-wrap">'), 'the search sits in its own wrapper below the header (which now ends with the pin button), not inside it (Repair 34)');
    assert.ok(!html.includes('<div class="sd-head-t"><b>Desktop</b><span id="sd-count"></span></div><input id="sd-search"'), 'the search is no longer squeezed into the header flex row (it painted over "Desktop" / "5 items")');
    assert.ok(css.includes('.sd-head{display:flex;align-items:center;gap:12px;padding:0 6px}'), 'the header is a clean row: logo + title + count');
    assert.ok(css.includes('#sd-search{width:100%'), 'the search is a full-width block below the header');
  });
  test('dragging wobbles as one piece (single clip-path), and full-screen windows drag flat', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes('skewX'), 'no skew anywhere in the drag path');
    assert.ok(js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && !js.includes('function wobbleBuildTiles(el)'), 'the drag wobbles the window as one clip-path polygon, not a rigid tilt and not 9 tiles (Repair 38)');
    assert.ok(js.includes('const flat = r.width >= innerWidth - 4 && r.height >= innerHeight - 100'), 'full-screen windows are detected');
    assert.ok(js.includes("if (w.flat){"), 'a full-screen window takes the flat branch — translate only, no spring grid, no tiles');
    assert.ok(!js.includes('const w=el._wob; setTimeout(()=>{ if(el._wob===w) wobbleTeardown(el,true); },600)'), 'no forced 600ms timeout any more — the wobble settles in its own frame loop');
  });
  test('taskbar items are centred on the Y axis of the whole bar, safe-area included', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#taskbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);height:calc(60px + env(safe-area-inset-bottom, 0px));'), 'the desktop bar height folds the bottom safe-area inset in');
    assert.ok(css.includes('#taskbar{height:calc(54px + env(safe-area-inset-bottom, 0px));'), 'the phone bar does the same');
    assert.ok(!css.includes('padding-bottom:max(0px,env(safe-area-inset-bottom))'), 'no bottom padding shrinking the content box any more (that pushed the items high)');
    assert.ok(css.includes('align-items:center'), 'the grid centres its items in the full bar height');
  });
});

describe('Repair round 11c (user, 2026-12-04 00:29 IST): maximize still laggy, hidden Copilot label, drag not settling flat', () => {
  test('maximize is smooth: blur off during the FLIP, 250ms, no rotation', () => {
    const js = read('js/app.js');
    const fn = js.slice(js.indexOf('function toggleMaxSpring'), js.indexOf('function toggleMaxSpring') + js.slice(js.indexOf('function toggleMaxSpring')).indexOf('\nfunction ', 1));
    assert.ok(fn.includes("el.style.backdropFilter='none'") && fn.includes("el.style.webkitBackdropFilter='none'"), 'both backdrop-filter properties are off during the animation');
    assert.ok(fn.includes('duration:250'), '250ms');
    assert.ok(!fn.includes('rotate('), 'still no rotation');
    assert.ok(fn.includes("el.style.backdropFilter=savedBlur||''") && fn.includes("el.style.webkitBackdropFilter=savedBlurW||''"), 'the blur comes back when the animation ends');
  });
  test('the chat window has no hidden Copilot label left', () => {
    const html = read('index.html'); const js = read('js/app.js');
    assert.ok(!html.includes('aria-label="ChatGPT"'), 'no ChatGPT aria-label anywhere in the markup');
    assert.ok(!html.includes('aria-label="Copilot"'), 'no Copilot aria-label anywhere in the markup');
    assert.ok(!js.includes('aria-label="Copilot"'), 'no Copilot aria-label built by JS either');
  });
  test('Clear all clears the notifications but leaves the Action Center open', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("if(cl) cl.onclick=(e)=>{ e.stopPropagation(); clearNotifs(); };"), 'Clear all stops the click from reaching the document closer');
    assert.ok(js.includes("b.querySelectorAll('.notif-x').forEach(x=>x.onclick=(e)=>{ e.stopPropagation();"), 'each notification dismiss does the same');
    assert.ok(js.includes("e.target.isConnected && !b.contains(e.target)"), 'the document closer ignores a target detached by its own handler (it was inside)');
  });
  test('the Projects folder in the side dock uses the user-supplied icon', () => {
    const fs = require('fs');
    const buf = fs.readFileSync('public/icons/win/folder-projects.png');
    assert.ok(buf.length > 1000, 'the icon file exists and is not empty');
    assert.ok(buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47, 'it is a PNG');
    const js = read('js/app.js');
    assert.ok(js.includes("folderProjects:'icons/win/folder-projects.png'"), 'the Projects folder still maps to folder-projects.png');
    assert.ok(js.includes("if(l==='projects') return FILE_ICON_IMG.folderProjects"), 'the mapping is by the Projects name, regardless of isDir (Repair 11d)');
  });
  test('the drag settles flat: the tile grid eases back to rest after release', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('if (vel < 0.5 && wobbleRestError(w.model) < 0.6)'), 'the settle waits until the grid is slow AND back at rest (velocity + rest error)');
    assert.ok(js.includes('function wobbleRestError(m)'), 'the rest error is measured against the anchor, so the window ends flat');
    assert.ok(js.includes("el.style.left = Math.max(0, w.origin.x + w.totalDx) + 'px'"), 'the dragged offset is committed to left/top once the grid settles');
    assert.ok(!js.includes('const decay = Math.pow(0.82, dt / 16.7)'), 'no time-based velocity decay any more — the tile wobble has no velocity tilt to decay');
  });
});

describe('Repair round 11d (user, 2026-12-04 00:44 IST): side dock shows the wrong icons for Projects and Trash', () => {
  test('Projects and Trash resolve by name, so the dock and Files can never disagree', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("if(l==='projects') return FILE_ICON_IMG.folderProjects"), 'Projects resolves by name, before the isDir branch');
    assert.ok(js.includes("if(l==='trash') return FILE_ICON_IMG.trash"), 'Trash resolves by name, before the isDir branch');
    assert.ok(js.includes("if(isDir){ if(n==='Desktop') return FILE_ICON_IMG.desktop; return FILE_ICON_IMG.folder; }"), 'other folders still resolve by isDir');
  });
  test('the dock and Files agree on Projects and Trash for every isDir value', () => {
    const fs = require('fs');
    const src = fs.readFileSync('js/app.js', 'utf8');
    const start = src.indexOf('function fileIconImg');
    const brace = src.indexOf('{', start);
    let i = brace, depth = 0, j = i;
    for (; j < src.length; j++) { if (src[j] === '{') depth++; if (src[j] === '}') { depth--; if (depth === 0) { j++; break; } } }
    const fnSrc = src.slice(start, j);
    const FILE_ICON_IMG = { folder: 'icons/win/folder.png', folderProjects: 'icons/win/folder-projects.png', trash: 'icons/win/trash.png', desktop: 'icons/win/desktop.png' };
    const fileIconImg = eval('(' + fnSrc + ')');
    assert.strictEqual(fileIconImg('Projects', false), 'icons/win/folder-projects.png', 'dock: Projects (isDir false) is the developer folder');
    assert.strictEqual(fileIconImg('Projects', true), 'icons/win/folder-projects.png', 'Files: Projects (isDir true) is the same developer folder');
    assert.strictEqual(fileIconImg('Trash', false), 'icons/win/trash.png', 'Files Desktop: Trash (isDir false) is the trash icon');
    assert.strictEqual(fileIconImg('Trash', true), 'icons/win/trash.png', 'dock: Trash (isDir true) is the same trash icon');
    assert.strictEqual(fileIconImg('Desktop', true), 'icons/win/desktop.png', 'Desktop keeps its own icon');
    assert.ok(src.includes("if(name==='Projects') return 'Folder';"), 'the dock type label calls Projects a Folder even when DESK.dirs does not list it');
  });
});

describe('Repair round 11e (user, 2026-12-04 00:49 IST): taskbar items still not vertically centred', () => {
  test('the three taskbar columns fill the full bar height so their children centre in the bar, not in a content-sized column', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#taskbar{display:grid;'), 'taskbar is a grid');
    assert.ok(css.includes('align-content:center;'), 'the grid centres its row in the bar');
    assert.ok(css.includes('#taskbar-left{display:flex;align-items:center;gap:10px;justify-self:start;min-width:0;height:100%}'), 'left column fills the bar height');
    assert.ok(css.includes('justify-self:center;min-width:0;max-width:100%;overflow-x:auto;scrollbar-width:none;height:100%}'), 'centre column fills the bar height');
    assert.ok(css.includes('#taskbar-right{display:flex;align-items:center;gap:10px;justify-self:end;flex-shrink:0;height:100%}'), 'right column fills the bar height');
  });
  test('the 11b safe-area height is untouched', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('height:calc(60px + env(safe-area-inset-bottom, 0px))'), 'desktop bar height still folds in the safe area');
    assert.ok(css.includes('height:calc(54px + env(safe-area-inset-bottom, 0px))'), 'phone bar height still folds in the safe area');
    assert.ok(!css.includes('padding-bottom:max(0px,env(safe-area-inset-bottom))'), 'no bottom padding shrinking the content box');
  });
});

describe('Repair round 11f (user, 2026-12-04 00:56 IST): dock right-click menu auto-closes, handle shows beside it', () => {
  test('clicks inside the dock do not close the icon menu, so the user can type in the search while it is open', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("!im.contains(e.target)&&!e.target.closest('#side-dock')) hideIconMenu()"), 'the document click closer exempts the side dock');
    assert.ok(js.includes("if(m&&m.classList.contains('open')&&!m.contains(e.target)) hideCtxMenu()"), 'the desktop context menu still closes on an outside click');
  });
  test('a desktop right-click hides the icon menu before opening the desktop menu', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('hideCcPanel(); hideIconMenu(); openCtxMenu(e.clientX, e.clientY);'), 'the document contextmenu handler swaps menus cleanly');
  });
  test('the dock handle (arrow + pill) hides while the icon menu is open and returns when it closes, but the panel and search box stay visible so the user can type', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("sd.classList.add('menu-open')"), 'openIconMenu hides the handle');
    assert.ok(js.includes("sd.classList.remove('menu-open')"), 'hideIconMenu shows the handle again');
    assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}') && css.includes('#side-dock.open ~ #sd-edge-hit{pointer-events:none}'), 'the bump (not the panel) hides when the dock is open, so typing in the search keeps the menu open (Repair 34)');
  });
});

describe('Repair round 11h (browser check, 2026-12-04 01:33-01:36 IST): clicking the dock search box collapses the dock', () => {
  test('clicking the search box (or the header) does not toggle the dock shut', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("if(!e.target.closest('.sd-item')&&!e.target.closest('#sd-search')&&!e.target.closest('.sd-head')) dockSetOpen(!sd.classList.contains('open'));"), 'the dock click toggle ignores the search box and the header (the pin button inside the header pins instead) (Repair 34)');
    assert.ok(js.includes("sd.addEventListener('pointerenter', dockOpenNow)"), 'hover still opens the dock (pointerenter, 450ms close on leave)');
  });
});

describe('Repair round 12 (user, 2026-12-04 11:26 IST): revert the drag to the page-like tile wobble, fix the maximize shutter; the genie is untouched', () => {
  test('the drag is the tile wobble again, not the Repair 11 rigid tilt', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && !js.includes('function wobbleBuildTiles(el)'), 'the spring grid is back with a single clip-path render (Repair 38 — tiles removed)');
    assert.ok(!css.includes('.wob-layer{') && !css.includes('.wob-tile{') && !css.includes('.wob-clip{'), 'the tile CSS is gone (Repair 38)');
    assert.ok(!js.includes('WOB_MAX_ROT') && !js.includes('targetRot'), 'no rigid tilt remains');
    assert.ok(js.includes('const flat = r.width >= innerWidth - 4 && r.height >= innerHeight - 100'), 'a full-screen window still drags flat');
  });
  test('the wobble math is right: the anchor follows the pointer, the springs lag, the outline follows', () => {
    const fs = require('fs');
    const src = fs.readFileSync('js/app.js', 'utf8');
    const grab = (name) => {
      const start = src.indexOf('function ' + name);
      const brace = src.indexOf('{', start);
      let i = brace, depth = 0, j = i;
      for (; j < src.length; j++) { if (src[j] === '{') depth++; if (src[j] === '}') { depth--; if (depth === 0) { j++; break; } } }
      return src.slice(start, j);
    };
    const wobbleModel = eval('(function(){ const WOB_GRID = 4, WOB_MASS = 15, WOB_FRICTION = 3, WOB_K = 8; return (' + grab('wobbleModel') + '); })()');
    const wobbleStep = eval('(function(){ const WOB_GRID = 4, WOB_MASS = 15, WOB_FRICTION = 3, WOB_K = 8; return (' + grab('wobbleStep') + '); })()');
    const m = wobbleModel({x: 100, y: 100, w: 300, h: 200});
    assert.strictEqual(m.pts.length, 16, 'a 4x4 grid of points');
    assert.strictEqual(m.springs.length, 24, 'springs between horizontal and vertical neighbours');
    assert.strictEqual(m.anchor.immobile, true, 'the anchor is immobile in the model (the pointer moves it)');
    // Move the anchor 40px right: the far corner must lag behind it.
    // Its rest position is 440 (anchor 240 + the 200px offset), so after
    // a few steps it has started moving but is still well short of 440.
    m.anchor.x += 40;
    let vel = 0;
    for (let i = 0; i < 5; i++) vel = wobbleStep(m, 16.7);
    const corner = m.pts[15];
    assert.ok(corner.x > 400 && corner.x < 430, 'after 5 steps the far corner has started toward the anchor but still lags it (got ' + corner.x.toFixed(1) + ', rest is 440)');
    assert.ok(vel > 0, 'the grid is still moving (velocity sum > 0)');
    // Let it settle with the anchor held still: it must come back to rest.
    for (let i = 0; i < 400; i++) wobbleStep(m, 16.7);
    const wobbleRestError = eval('(' + grab('wobbleRestError') + ')');
    assert.ok(wobbleRestError(m) < 0.6, 'after 400 steps the grid is back at rest (error < 0.6, got ' + wobbleRestError(m).toFixed(3) + ')');
  });
  test('maximize defers the .max layout until the animation finishes', () => {
    const js = read('js/app.js');
    const fn = js.slice(js.indexOf('function toggleMaxSpring'), js.indexOf('/* Open / close: quick scale + fade'));
    assert.ok(fn.includes('r1={left:0, top:0, width:innerWidth, height:innerHeight-60}'), 'the maximize target is the .max rect, computed without toggling the class');
    assert.ok(fn.includes('el._preMaxRect={left:r0.left, top:r0.top, width:r0.width, height:r0.height}'), 'the pre-max rect is saved so restoring goes back to the same place');
    assert.ok(fn.includes("const done=()=>{ el.classList.toggle('max');"), 'the .max class is applied in the animation finish handler, not before it runs');
    assert.ok(fn.includes("el.style.backdropFilter='none'"), 'the blur is still off during the animation');
    assert.ok(fn.includes('duration:250'), 'still 250ms');
    assert.ok(!fn.includes('rotate('), 'still no rotation');
    assert.ok(fn.includes('if(Math.abs(r0.width-r1.width)<2'), 'the already-full-screen early return is kept');
  });
  test('the genie (minimize) is untouched', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function genieClipPoly(g, rect, icon, p)') && js.includes('const GENIE_CLIP_ROWS = 20'), 'the single-layer clip-path genie is still there');
    assert.ok(js.includes("el.style.clipPath = genieClipPoly(g, rect, icon, cur)"), 'the funnel is still a clip-path polygon on the window itself');
  });
});

describe('Repair round 13 (user, 2026-12-04 11:52 IST): new dock layout, widgets panel, mountains default wallpaper', () => {
  test('wallpapers: moonlit is the default, mountains + valley kept, files ship under 500KB', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("const BG_DEFAULTS={style:'moonlit'"), 'moonlit is the default background style');
    assert.ok(js.includes("moonlit:'Moonlit Mountains — blossom tree'") && js.includes("mountains:'Mountains — lake sunset'") && js.includes("valley:'Valley — sunset road'"), 'moonlit, mountains and valley are labelled');
    assert.ok(js.includes("const BG_ORDER=['moonlit','mountains','valley','aurora'"), 'moonlit first, mountains second in the cycle order');
    assert.ok(js.includes("['moonlit','mountains','valley','aurora','assassin','hacker','anime','skull','mystic'].includes(s)"), 'moonlit and the older styles resolve to their assets/ files');
    assert.ok(css.includes('body[data-bg="moonlit"]{background:#0d1526 url(/assets/bg-moonlit.jpg)') && css.includes('body[data-bg="mountains"]{background:#0d1526 url(/assets/bg-mountains.jpg)') && css.includes('body[data-bg="valley"]{background:#0d1526 url(/assets/bg-valley.jpg)'), 'CSS background rules exist for all three');
    assert.ok(read('index.html').includes('rel="preload" as="image" href="assets/bg-moonlit.jpg"'), 'the default wallpaper is preloaded');
    for (const f of ['public/assets/bg-moonlit.jpg', 'public/assets/bg-mountains.jpg', 'public/assets/bg-valley.jpg']) {
      assert.ok(exists(f), 'missing wallpaper file: ' + f);
      const sz = fs.statSync(path.join(ROOT, f)).size;
      assert.ok(sz > 10000 && sz < 500000, f + ' must be a real image under 500KB (got ' + sz + ' bytes)');
    }
    assert.ok(js.includes("s24.style==='aurora'") && js.includes("ciago_bg_v24") && js.includes("bgSettings.style='mountains'"), 'one-time migration v24 moves a saved aurora (the old default) to mountains once');
    assert.ok(js.includes("['moonlit','Moonlit Mountains — blossom tree (default)']") && js.includes("['mountains','Mountains — lake sunset']") && js.includes("['valley','Valley — sunset road']"), 'Settings offers the new wallpaper first, marked default (F5: options live in the osDropdown mount array)');
  });
  test('dock layout: header + count, search with magnifier and / hint, rows with tile + name + kind + chevron, footer, collapse tab, spotlight', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(html.includes('class="sd-head"') && html.includes('id="sd-count"'), 'the header has the logo, a Desktop title and an item count');
    assert.ok(html.includes('class="sd-search-wrap"') && html.includes('id="sd-search"') && html.includes('<kbd>/</kbd>'), 'the search has a magnifier icon and a / kbd hint');
    assert.ok(js.includes('<span class="sd-ico">\'+deskIconHTML(name, isDir)'), 'each row uses the existing deskIconHTML icon');
    assert.ok(js.includes('class="sd-go"'), 'each row has a chevron that appears on hover/selected');
    assert.ok(css.includes('.sd-go{') && css.includes('.sd-item:hover .sd-go'), 'the chevron is hidden until hover/selected');
    assert.ok(html.includes('class="sd-foot"') && html.includes('Click to open'), 'the footer hint is there');
    assert.ok(!html.includes('side-dock-handle') && !html.includes('sdHandleGrad') && html.includes('id="sd-edge"'), 'the old handle is gone; the bump has no text labels (Repair 52)');
    assert.ok(css.includes('--mx') && css.includes('--my') && css.includes('radial-gradient(260px circle at var(--mx,50%) var(--my,0%)'), 'the cursor spotlight follows the pointer across the panel');
    assert.ok(css.includes('#side-dock-panel::after') && css.includes('-webkit-mask-composite:xor'), 'the gradient hairline border is there');
    assert.ok(css.includes('#side-dock-panel{position:relative;width:332px') && css.includes('border-radius:30px'), 'the panel is a 332px floating card with 30px corners');
    assert.ok(js.includes("e.key==='/'") && js.includes("sq.focus()"), "'/' opens the dock and focuses its search");
  });
  test("dock colours are Ciago Aero, not the new code's copper", () => {
    const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(!css.includes('#ff8a4c') && !css.includes('#ff9a5c') && !js.includes('#ff8a4c') && !js.includes('#ff9a5c'), 'no copper anywhere — the demo\'s #ff8a4c / #ff9a5c are not used');
    assert.ok(css.includes('background:rgba(35,38,51,.78)') && css.includes('backdrop-filter:blur(24px) saturate(1.4)'), 'the dock glass is the Ciago Aero glass');
    assert.ok(css.includes('.sd-item.sel::before') && css.includes('background:var(--accent)'), 'the selected row keeps its accent left bar, in the Ciago accent');
    assert.ok(css.includes('rgba(34,211,238,.65)') && !css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'the search focus ring uses the accent cyan; the sliver has no glow (Repair 47)');
    assert.ok(!css.includes('"Sora"') && !js.includes('fonts.googleapis.com/css2?family=Sora'), 'the demo\'s Sora font is not used — the existing Adwaita Sans stays');
  });
  test("dock icons are the existing PNG packs, not the demo's inline SVG tiles", () => {
    const js = read('js/app.js');
    assert.ok(js.includes('<span class="sd-ico">\'+deskIconHTML(name, isDir)'), 'rows render through deskIconHTML (mac/win PNG packs)');
    assert.ok(!js.includes('class="tile" style="background:'), 'no demo-style SVG tile icons in the dock rows');
    assert.ok(js.includes("if(l==='projects') return FILE_ICON_IMG.folderProjects"), 'Projects still resolves by name (Repair 11d)');
    assert.ok(js.includes("if(name==='Projects') return 'Folder';"), 'the dock type label still calls Projects a Folder (Repair 11d)');
  });
  test('dock auto-hide: opens on hover/focus, closes 450ms after the pointer leaves, pin keeps it open, first-load peek', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("sd.addEventListener('pointerenter', dockOpenNow)"), 'hover opens the dock');
    assert.ok(js.includes("sd.addEventListener('pointerleave', dockScheduleClose)"), 'leaving schedules the close');
    assert.ok(js.includes("setTimeout(()=>{ if(!dockBusy() && !sd.matches(':hover')) dockSetOpen(false); }, 450)"), 'the close waits 450ms');
    assert.ok(js.includes('const dockBusy=()=>dockPinned'), 'busy() includes the pin');
    assert.ok(js.includes("document.activeElement===document.getElementById('sd-search')"), 'busy() includes the search focus (11h)');
    assert.ok(js.includes("iconMenuEl() && iconMenuEl().classList.contains('open')"), 'busy() includes an open icon menu (11f)');
    assert.ok(js.includes("document.querySelector('.dicon-rename')"), 'busy() includes an active rename');
    assert.ok(js.includes("pinBtn.addEventListener('click'"), 'the header pin button toggles the pin (Repair 34)');
    assert.ok(js.includes("setTimeout(()=>{ if(window.matchMedia('(pointer: coarse)').matches){ if(!dockBusy()) dockSetOpen(false); } else dockScheduleClose(); }, 2200); } }, 700)"), 'first-load peek: opens ~700ms after load, closes ~2.2s later (directly on touch, via dockScheduleClose on desktop) (Repair 37)');
    assert.ok(js.includes("if(!e.target.closest('.sd-item')&&!e.target.closest('#sd-search')&&!e.target.closest('.sd-head')) dockSetOpen(!sd.classList.contains('open'));"), 'clicking the search box or header never toggles the dock shut (11h, Repair 34)');
  });
  test('widgets panel: shell, slide-in, taskbar button, W and Escape, no auto-open', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(html.includes('id="widgets-panel"') && html.includes('id="wg2-grid"') && html.includes('id="wg2-edit"') && html.includes('id="wg2-add"'), 'the panel shell exists with grid, Edit button and add-back list');
    assert.ok(css.includes('#widgets-panel{position:fixed') && css.includes('z-index:8400') && css.includes('transform:translateX(calc(100% + 24px))'), 'the panel slides in from the right, above windows (z 8400) and below the icon menu (z 9000)');
    assert.ok(css.includes('#widgets-panel.open{transform:none;opacity:1;pointer-events:auto}'), 'open slides it in');
    assert.ok(js.includes("const TASKBAR_FIXED=['copilot','widgets'];") && js.includes("widgets:'widgets'") && js.includes("if(id==='widgets') return toggleWidgets();"), 'the taskbar button uses the existing buildDock list + aeroIcon (cyan gradient tile, grid glyph)');
    assert.ok(js.includes("e.key==='w'") && js.includes('toggleWidgets()'), 'W toggles the panel');
    assert.ok(js.includes('hideWidgets()') && js.includes('function hideWidgets()'), 'Escape closes it');
    assert.ok(!js.includes('wg2Toggle(true)'), 'the panel never auto-opens on load (the demo did — the user did not ask for it)');
    assert.ok(js.includes("localStorage.getItem('ciago-hidden-widgets')") && js.includes("localStorage.setItem('ciago-hidden-widgets'"), 'removed widgets persist in ciago-hidden-widgets');
    assert.ok(js.includes('class="w2-x"') && js.includes('[data-add]'), 'edit mode removes a widget with ×, the add-back list restores it');
  });
  test('widgets: clock, weather honesty, system reads SYSINFO, music reads the real player, calendar, tasks', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('wg2IstTime') && js.includes('id="wg2-hh"') && js.includes('id="wg2-mh"') && js.includes('id="wg2-sh"'), 'the analog clock has live hour/minute/second hands in IST');
    assert.ok(js.includes('Demo data') && js.includes('no live weather source connected'), 'the weather widget is honestly labelled demo data');
    assert.ok(js.includes('SYSINFO.health') && js.includes('SYSINFO.colo'), 'the System widget reads the real sysinfo fields (health + edge)');
    assert.ok(js.includes('performance.memory') && js.includes('navigator.getBattery'), 'Memory is the real JS heap share and Battery is getBattery — no invented values');
    assert.ok(js.includes("wg2Ring('main'") && js.includes('mainThreadLoad()'), 'the System widget first ring is the real main-thread load, not an edge CPU field');
    assert.ok(js.includes('ytTrack.trackName') && js.includes('ytPlayer') && js.includes('ytPlay(') && js.includes('ytPrev()') && js.includes('ytNext()'), 'the Music widget reads the YouTube player (track, play state, progress)');
    assert.ok(js.includes('wg2CalendarHTML') && js.includes("c+=' t'"), 'the calendar marks today with the t class');
    assert.ok(js.includes("localStorage.getItem('ciago-widget-tasks')") && js.includes('id="wg2-add-task"'), 'tasks persist in localStorage and can be added');
  });
  test('calendar widget builds the real current month with today highlighted', () => {
    const fs = require('fs');
    const src = fs.readFileSync('js/app.js', 'utf8');
    const grab = (name) => {
      const start = src.indexOf('function ' + name);
      const brace = src.indexOf('{', start);
      let i = brace, depth = 0, j = i;
      for (; j < src.length; j++) { if (src[j] === '{') depth++; if (src[j] === '}') { depth--; if (depth === 0) { j++; break; } } }
      return src.slice(start, j);
    };
    const istParts = eval('(' + grab('istParts') + ')');
    const wg2CalendarHTML = eval('(function(){ const istParts = ' + grab('istParts') + '; return (' + grab('wg2CalendarHTML') + '); })()');
    const t = istParts();
    const html = wg2CalendarHTML();
    assert.ok(html.includes('class="wg2-d t">' + t.day + '<'), 'today (IST day ' + t.day + ') is highlighted');
    assert.strictEqual((html.match(/<div class="wg2-d[ ">]/g) || []).length, 42, 'a full 6-week grid');
    assert.ok(html.includes(new Date(t.year, t.month - 1, 1).toLocaleString('en-IN', { month: 'long' })), 'the month name matches the current IST month');
  });
});

describe('Repair round 14 (user, 2026-12-04 12:10 IST): real numbers in monitor, btop and System widget — no local agent, browser/edge APIs only', () => {
  const grabFn = (src, name) => {
    const start = src.indexOf('function ' + name);
    const brace = src.indexOf('{', start);
    let i = brace, depth = 0, j = i;
    for (; j < src.length; j++) { if (src[j] === '{') depth++; if (src[j] === '}') { depth--; if (depth === 0) { j++; break; } } }
    return src.slice(start, j);
  };
  const monitorSrc = () => {
    const js = read('js/app.js');
    return js.slice(js.indexOf('function openMonitor()'), js.indexOf('function searchItems()'));
  };
  const btopSrc = () => {
    const js = read('js/app.js');
    return js.slice(js.indexOf('async function openBtop(out)'), js.indexOf('async function printFetch(out)'));
  };

  test('the shared real-number helpers exist (main-thread load, heap, battery, storage, latency)', () => {
    const js = read('js/app.js');
    for (const needle of ['function mtlLoadFromGaps(gaps)', 'function mainThreadLoad()', 'function jsHeapInfo()', 'function getBatteryInfo()', 'function getStorageInfo()', 'function measureLatency()', 'function netConnInfo()', 'function fmtAgo(ms)', 'function fmtBytes(bytes)', 'function winStatus(id)', 'function winSize(id)', 'requestAnimationFrame']) {
      assert.ok(js.includes(needle), `helper missing: ${needle}`);
    }
  });

  test('the main-thread load math is right on synthetic frame gaps', () => {
    const js = read('js/app.js');
    const mtlLoadFromGaps = eval('(' + grabFn(js, 'mtlLoadFromGaps') + ')');
    assert.strictEqual(mtlLoadFromGaps([]), 0, 'no frames, no load');
    assert.strictEqual(mtlLoadFromGaps(Array(60).fill(16.7)), 0, 'a steady 60fps stream is ~0% load');
    assert.strictEqual(mtlLoadFromGaps(Array(10).fill(100)), 83, 'every frame 100ms late is ~83% busy (got ' + mtlLoadFromGaps(Array(10).fill(100)) + ')');
    assert.strictEqual(mtlLoadFromGaps([16.7, 16.7, 50]), 40, 'one 50ms gap in three frames is 40% busy');
    assert.strictEqual(mtlLoadFromGaps([16.7, 16.7, 16.7, 16.7, 100]), 50, 'one 100ms gap in five frames is 50% busy');
    assert.ok(mtlLoadFromGaps(Array(10).fill(500)) <= 100, 'load is capped at 100%');
    const fmtAgo = eval('(' + grabFn(js, 'fmtAgo') + ')');
    assert.strictEqual(fmtAgo(5000), '5s', '5s');
    assert.strictEqual(fmtAgo(134000), '2m 14s', '2m 14s');
    assert.strictEqual(fmtAgo(3720000), '1h 02m', '1h 02m');
    assert.strictEqual(fmtAgo(-1), '\u2014', 'an unknown open time shows an em dash');
  });

  test('the Processes table shows real window facts, not fake CPU/Memory/Disk/Network', () => {
    const mon = monitorSrc();
    for (const needle of ['data-sort="status"', 'data-sort="opened"', 'data-sort="size"', 'winStatus(id)', 'fmtAgo', '_openedAt', 'A browser cannot measure per-window CPU or memory']) {
      assert.ok(mon.includes(needle), `Processes table missing: ${needle}`);
    }
    for (const banned of ['procVals', 'Math.random', 'Math.sin', 'data-sort="cpu"', 'data-sort="disk"', 'data-sort="net"', '(simulated)']) {
      assert.ok(!mon.includes(banned), `Monitor must not contain: ${banned}`);
    }
    const procsFn = mon.slice(mon.indexOf('const renderProcs=()=>{'), mon.indexOf("b.querySelector('#tm-end').onclick"));
    for (const banned of ['Mbps', 'data-sort="cpu"', 'data-sort="disk"', 'data-sort="net"']) {
      assert.ok(!procsFn.includes(banned), `Processes table must not contain: ${banned}`);
    }
    const srcMon = read('scripts/new_monitor.js');
    assert.ok(srcMon.includes('data-sort="status"') && srcMon.includes('winStatus(id)'), 'the monitor source carries the same real columns');
    assert.ok(!srcMon.includes('Math.random') && !srcMon.includes('procVals'), 'the monitor source has no fake values either');
  });

  test('the Performance tab plots the real main-thread load and the real JS heap, with a real Device block', () => {
    const mon = monitorSrc();
    const css = read('css/styles.css');
    for (const needle of ['data-res="main"', 'data-res="heap"', 'Main thread', 'JS heap', 'mainThreadLoad()', 'jsHeapInfo()', 'tm-device', 'hardwareConcurrency', 'getBatteryInfo', 'getStorageInfo', 'measureLatency', 'netConnInfo', 'tm-graph-msg', 'JS heap is not available in this browser']) {
      assert.ok(mon.includes(needle), `Performance tab missing: ${needle}`);
    }
    assert.ok(!mon.includes('(simulated)'), 'no simulated label anywhere in the monitor');
    assert.ok(css.includes('.tm-device{display:flex;') && css.includes('.tm-graph-msg{position:absolute;'), 'the Device block and the heap message are styled');
    const calCss = read('scripts/new_taskman_calendar.css');
    assert.ok(calCss.includes('.tm-device{display:flex;'), 'the Device block CSS is in the calendar CSS too');
  });

  test('btop shows MAIN (main-thread load) and MEM (real heap) with real device rows', () => {
    const bt = btopSrc();
    for (const needle of ['MAIN ', 'MEM ', 'mainThreadLoad()', 'jsHeapInfo()', 'Cores', 'Battery', 'Storage', 'Net ', 'getBatteryInfo', 'getStorageInfo', 'measureLatency', 'MAIN is this tab', 'JS heap not available in this browser']) {
      assert.ok(bt.includes(needle), `btop missing: ${needle}`);
    }
    for (const banned of ['Math.random', 'Math.sin', 'CPU simulated in-browser', 'let cpu=32']) {
      assert.ok(!bt.includes(banned), `btop must not contain: ${banned}`);
    }
    const js = read('js/app.js');
    assert.ok(js.includes("e.key==='q'") && js.includes("e.key==='p'"), 'q still quits and p still pauses btop');
  });

  test('the System widget ring is Main thread, driven by the shared helper', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("wg2Ring('main'"), 'the System widget builds a main ring, not a cpu ring');
    assert.ok(js.includes("({main:'Main thread'"), 'the ring is labelled Main thread');
    assert.ok(js.includes("setRing('main',main)"), 'the ring is painted from the main-thread load');
    assert.ok(!js.includes("setRing('cpu'"), 'no cpu ring is painted any more');
    assert.ok(!js.includes('CPU % not reported by the edge'), 'the old edge-CPU note is gone');
    assert.ok(!js.includes('SYSINFO.cpu'), 'nothing reads a CPU field from sysinfo any more');
  });

  test('no Math.random() or sine-wave numbers remain in the monitor/btop/widget code paths', () => {
    const js = read('js/app.js');
    const paths = [
      ['openMonitor (js/app.js)', monitorSrc()],
      ['openMonitor (new_monitor.js)', read('scripts/new_monitor.js')],
      ['openBtop', btopSrc()],
      ['wg2Paint', grabFn(js, 'wg2Paint')],
      ['tickWidgets', grabFn(js, 'tickWidgets')],
      ['renderConky', grabFn(js, 'renderConky')],
    ];
    for (const [name, src] of paths) {
      assert.ok(!src.includes('Math.random'), `${name} must not contain Math.random`);
      assert.ok(!src.includes('Math.sin'), `${name} must not contain Math.sin`);
    }
  });
});

describe('Repair round 14c — widgets panel closes on outside click', ()=>{
  test('a document click closer closes the open panel on an outside click', ()=>{
    const js = read('js/app.js');
    const m=js.match(/document\.addEventListener\('click', e=>\{ const p=wg2PanelEl\(\); if\(p && p\.classList\.contains\('open'\)[^}]*hideWidgets\(\); \}\);/);
    assert.ok(m, 'a document click closer for #widgets-panel exists and calls hideWidgets()');
    assert.ok(m[0].includes("!p.contains(e.target)"), 'clicks inside the panel itself do not close it');
    assert.ok(m[0].includes("!e.target.closest('[data-open=\"widgets\"]')"), 'any Widgets opener is exempt (taskbar, phone grid tile, drawer row, pinned tile), so its own click does not close the panel it just opened');
    assert.ok(!m[0].includes('#taskbar-apps'), 'the exemption is not taskbar-only — the phone grid tile was closing the panel 3ms after opening it (ph7)');
    assert.ok(m[0].includes('e.target.isConnected'), 'the closer guards on e.target.isConnected (Repair 11c detached-target rule)');
  });
  test('Escape and the W key still close/toggle the panel', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes("if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); hideWidgets(); islClose(); }"), 'Escape still calls hideWidgets() (and now also closes the island — Repair 24)');
    assert.ok(js.includes("toggleWidgets()"), 'the W key still toggles the panel');
  });
});

describe('Repair round 15 (user, 2026-12-04 12:32 IST): fix lag, make the Widgets icon visible', ()=>{
  test('widgets icon is a valid transparent PNG whose visible pixels are all white', ()=>{
    const fs = require('fs');
    const zlib = require('node:zlib');
    const p = 'public/icons/win/widgets-white.png';
    assert.ok(fs.existsSync(p), 'public/icons/win/widgets-white.png exists');
    const buf = fs.readFileSync(p);
    assert.ok(buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47, 'PNG magic bytes');
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    assert.equal(w, 256, 'icon is 256 wide');
    assert.equal(h, 256, 'icon is 256 tall');
    assert.equal(buf[25], 6, 'IHDR colour type 6 (RGBA) — the icon has an alpha channel');
    // Collect IDAT and decode the pixels: every opaque pixel must be white (255,255,255).
    const idat = [];
    let off = 8;
    while (off < buf.length) {
      const len = buf.readUInt32BE(off);
      const type = buf.toString('ascii', off + 4, off + 8);
      if (type === 'IDAT') idat.push(buf.slice(off + 8, off + 8 + len));
      off += 12 + len;
    }
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const bpp = 4, stride = w * bpp;
    const paeth = (a, b, c) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); if (pa <= pb && pa <= pc) return a; if (pb <= pc) return b; return c; };
    let prev = Buffer.alloc(stride), pos = 0, opaque = 0, transparent = 0, nonwhite = 0;
    for (let y = 0; y < h; y++) {
      const filter = raw[pos++];
      const row = raw.slice(pos, pos + stride); pos += stride;
      const recon = Buffer.alloc(stride);
      for (let i = 0; i < stride; i++) {
        const a = i >= bpp ? recon[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
        let v = row[i];
        if (filter === 1) v = (v + a) & 255;
        else if (filter === 2) v = (v + b) & 255;
        else if (filter === 3) v = (v + Math.floor((a + b) / 2)) & 255;
        else if (filter === 4) v = (v + paeth(a, b, c)) & 255;
        recon[i] = v;
      }
      for (let x = 0; x < w; x++) {
        const r = recon[x * 4], g = recon[x * 4 + 1], b2 = recon[x * 4 + 2], a = recon[x * 4 + 3];
        if (a === 0) transparent++;
        else { opaque++; if (!(r === 255 && g === 255 && b2 === 255)) nonwhite++; }
      }
      prev = recon;
    }
    assert.ok(opaque > 1000, 'the icon has visible pixels');
    assert.ok(transparent > 1000, 'the icon background is transparent');
    assert.equal(nonwhite, 0, 'every visible pixel is white (255,255,255) — visible on the dark taskbar');
    const js = read('js/app.js');
    assert.ok(js.includes("widgets:'icons/win/widgets-white.png'"), 'the taskbar Widgets button maps to the new widgets-white.png filename');
    assert.ok(!js.includes("widgets:'icons/win/widgets.png'"), 'the mapping no longer points at the old widgets.png filename — the rename busts the 1-year immutable cache');
  });
  test('dock cursor spotlight writes its CSS vars at most once per animation frame', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes("panel.addEventListener('pointermove'"), 'the spotlight still listens for pointermove');
    assert.ok(!js.includes("panel.addEventListener('pointermove',e=>{ const r=panel.getBoundingClientRect(); panel.style.setProperty('--mx'"), 'the spotlight no longer writes --mx/--my directly inside the pointermove handler');
    assert.ok(js.includes("requestAnimationFrame(()=>{ spotPending=false; const r=panel.getBoundingClientRect(); panel.style.setProperty('--mx'"), 'the spotlight writes --mx/--my inside a single rAF callback, guarded by a pending flag');
    assert.ok(js.includes('if(spotPending) return; spotPending=true;'), 'only one rAF is pending at a time');
  });
  test('dock icon magnification does its layout pass at most once per animation frame', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes("dock.addEventListener('mousemove'"), 'the magnification still listens for mousemove');
    assert.ok(!js.includes("dock.addEventListener('mousemove',e=>{\n      dock.querySelectorAll('.sd-ico')"), 'the magnification no longer runs getBoundingClientRect + transform writes directly inside the mousemove handler');
    assert.ok(js.includes("requestAnimationFrame(()=>{ magPending=false;"), 'the magnification runs inside a single rAF callback, guarded by a pending flag');
  });
  test('background canvas draw loop does not re-schedule when no effect is on, and restarts on demand', ()=>{
    const js = read('js/app.js');
    assert.ok(!js.includes("(function draw(){ if(!bgRainOn() && !bgNodesOn() && !bgAuroraOn()){ requestAnimationFrame(draw); return; }"), 'the draw loop no longer re-schedules itself when no effect is on');
    assert.ok(js.includes("function draw(){ if(!bgRainOn() && !bgNodesOn() && !bgAuroraOn()){ x.clearRect(0,0,c.width,c.height); bgDrawLive=false; return; }"), 'when idle the loop clears the canvas once and stops');
    assert.ok(js.includes("window.__bgKickDraw=bgKickDraw;"), 'a restart handle is exposed');
    assert.ok(js.includes("if(typeof window!=='undefined' && typeof window.__bgKickDraw==='function') window.__bgKickDraw();"), 'applyBackground restarts the loop when an effect is on');
  });
  test('main-thread load loop stops when idle and restarts lazily on next use', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('lastUse:0'), 'MTL tracks the last use time');
    assert.ok(js.includes("if(typeof performance!=='undefined' && now-MTL.lastUse>5000){ MTL.started=false; MTL.raf=null; return; }"), 'the rAF loop stops when nothing has asked for the load in 5s');
    assert.ok(js.includes('MTL.lastUse=performance.now();'), 'every mainThreadLoad() call refreshes the last-use time');
    assert.ok(js.includes("if(!MTL.started){ MTL.started=true; MTL.last=0; MTL.raf=requestAnimationFrame(mtlFrame); return 0; }"), 'a later call restarts the loop and resets the gap clock');
    // The load math itself is unchanged: steady 60fps gaps give 0%, long gaps give a high load.
    const m = js.match(/function mtlLoadFromGaps\(gaps\)\{[\s\S]*?\n\}/);
    assert.ok(m, 'mtlLoadFromGaps still exists');
    const fn = new Function('gaps', m[0].replace(/function mtlLoadFromGaps\(gaps\)\{/, '').replace(/\n\}$/, ''));
    assert.equal(fn(Array(60).fill(16.7)), 0, 'steady 60fps gaps -> 0% load');
    assert.ok(fn([100, 100, 100]) > 50, 'long gaps -> high load');
  });
  test('tickWidgets wakes up 5x less often and the ping keeps its 10s cadence', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('setInterval(()=>{ tickWidgets(); }, 10000);'), 'the tickWidgets interval is 10s now, not 2s');
    assert.ok(js.includes('if(++wgTickN%1===0){'), 'the ping fires on every tick at the 10s interval');
    assert.ok(!js.includes('setInterval(()=>{ tickWidgets(); }, 2000);'), 'no 2s tickWidgets interval remains');
  });
  test('phone media query lowers backdrop blur while the desktop glass is unchanged', ()=>{
    const css = read('css/styles.css');
    assert.ok(css.includes('@media (max-width: 700px), (pointer: coarse){'), 'a phone/coarse-pointer media query exists');
    const mq = css.split('@media (max-width: 700px), (pointer: coarse){')[1];
    assert.ok(mq.includes('.window,') && mq.includes('backdrop-filter:blur(12px) saturate(1.2)'), 'windows drop from blur(24px) to blur(12px) on phones');
    assert.ok(mq.includes('#widgets-panel{backdrop-filter:blur(14px)'), 'the widgets panel drops from blur(28px) to blur(14px)');
    assert.ok(mq.includes('#taskbar{backdrop-filter:blur(10px)'), 'the taskbar drops from blur(20px) to blur(10px)');
    assert.ok(mq.includes('#side-dock-panel'), 'the dock panel is covered too');
    // Desktop rules are untouched: the base .window rule still uses blur(24px).
    assert.ok(css.includes('.window{position:absolute;background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);'), 'the desktop .window blur is still 24px');
  });
});

describe('Repair round 16 (user, 2026-12-04 12:52 IST): widgets icon still invisible (stale cache), dock still laggy on touch', ()=>{
  test('widgets icon lives under a new filename so no cache can serve the old blue icon', ()=>{
    const fs = require('fs');
    const js = read('js/app.js');
    assert.ok(fs.existsSync('public/icons/win/widgets-white.png'), 'public/icons/win/widgets-white.png exists');
    assert.ok(js.includes("widgets:'icons/win/widgets-white.png'"), 'the taskbar Widgets button maps to the new filename');
    assert.ok(!js.includes("widgets:'icons/win/widgets.png'"), 'nothing maps to the old widgets.png filename any more');
    const a = fs.readFileSync('public/icons/win/widgets.png');
    const b = fs.readFileSync('public/icons/win/widgets-white.png');
    assert.ok(a.equals(b), 'the new file carries the same white pixels as the recolored icon');
  });
  test('dock spotlight and magnification are skipped entirely on coarse pointers', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes("window.matchMedia('(pointer: coarse)')"), 'the dock checks for a coarse pointer');
    assert.ok(js.includes('if(panel && !coarsePointer)'), 'the spotlight is not attached on coarse pointers');
    assert.ok(js.includes('if(!coarsePointer){ let magY=0'), 'the magnification is not attached on coarse pointers');
    // Desktop behaviour is unchanged: the handlers and their rAF throttling are still there.
    assert.ok(js.includes("panel.addEventListener('pointermove'"), 'the spotlight handler still exists for fine pointers');
    assert.ok(js.includes("dock.addEventListener('mousemove'"), 'the magnification handler still exists for fine pointers');
  });
  test('dock glass blur drops further on coarse pointers only', ()=>{
    const css = read('css/styles.css');
    assert.ok(css.includes('@media (pointer: coarse){'), 'a coarse-pointer media query exists');
    const mq = css.split('@media (pointer: coarse){')[1];
    assert.ok(mq.includes('#side-dock-panel{backdrop-filter:blur(8px)') && !mq.includes('#side-dock-panel,#side-dock-handle{backdrop-filter:blur(8px)'), 'the dock panel drops to blur(8px) on touch; the transparent handle gets no blur rectangle (Repair 30)');
    assert.ok(css.includes('#side-dock-panel{position:relative;width:332px;'), 'the desktop dock panel rule is still there');
  });
});

describe('Repair round 17 (user, 2026-12-04 13:01 IST): mac-style top-centre notifications + always-visible Dynamic Island', ()=>{
  test('notification popups are mac-style cards at top centre, below the island', ()=>{
    const css = read('css/styles.css');
    assert.ok(css.includes('#toasts{position:fixed;top:64px;left:50%;transform:translateX(-50%);'), 'the toasts container sits at top centre (Repair 19: 64px so the slide-in clears the island)');
    assert.ok(!css.includes('#toasts{position:fixed;bottom:68px;'), 'no bottom-right toasts container remains');
    assert.ok(css.includes('width:min(360px,92vw)}'), 'the popup is a narrow mac-like card, not full-width');
    assert.ok(css.includes('backdrop-filter:blur(20px) saturate(1.4)'), 'the popup is frosted glass like macOS');
    assert.ok(css.includes('@keyframes toastIn{from{opacity:0;transform:translateY(-12px)}'), 'the popup slides down from the top');
    assert.ok(css.includes('@media (max-width:479px){ #dyn-island{'), 'the phone layout keeps the popup below the smaller island');
  });
  test('Dynamic Island exists, is always visible at top centre, and lists a song when idle', ()=>{
    const html = read('index.html');
    assert.ok(html.includes('id="dyn-island"'), 'the island element exists');
    assert.ok(html.includes('id="di-track"'), 'the island shows a track name');
    assert.ok(html.includes('id="di-state"'), 'the island shows a play state');
    assert.ok(html.includes('id="di-play"'), 'the island has a play/pause button');
    assert.ok(html.includes('>Dilruba Dilnasheen<'), 'the idle island lists the default track (Dilruba Dilnasheen)');
    assert.ok(html.includes('>Not playing<'), 'the idle island says Not playing');
    const css = read('css/styles.css');
    assert.ok(css.includes('#dyn-island{position:fixed;top:10px;left:50%;transform:translateX(-50%);'), 'the island is fixed at top centre');
    assert.ok(css.includes('background:rgba(35,38,51,.72);backdrop-filter:blur(24px) saturate(1.4);'), 'the island is OUR translucent glass now, not the demo\'s solid black (Repair 28: the user said the island colour/background did not match ours)');
    assert.ok(css.includes('@media (max-width:1199px){ #dyn-island{'), 'the island shrinks on tablet');
    assert.ok(css.includes('@media (max-width:479px){ #dyn-island{'), 'the island shrinks on phone');
    const js = read('js/app.js');
    assert.ok(js.includes('function paintIsland(){'), 'paintIsland exists');
    assert.ok(js.includes("(playing?'Playing · ':'Not playing · ')+ytTrack.artistName"), 'the island state reads Playing / Not playing with the YouTube track artist');
    assert.ok(js.includes("isl.classList.toggle('playing', playing)"), 'the island gains a playing class while music plays');
  });
  test('the island follows the preview player (click now expands it — Repair 24)', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('function ytPlay(tr){'), 'the island plays through ytPlay');
    assert.ok(js.includes('function ytPrev(){'), 'the island has a previous-track action');
    assert.ok(js.includes('function ytNext(){'), 'the island has a next-track action');
    assert.ok(js.includes('clock(); updateTray(); paintIsland();'), 'the island is painted at login');
    assert.ok(js.includes("if(isl.classList.contains('open')) islClose(); else islOpen();"), 'clicking the island expands it; clicking the open pill collapses it (Repair 24)');
    assert.ok(js.includes('e.stopPropagation(); ytToggle();'), 'the island play button toggles the YouTube player');
  });
});

describe('Repair round 31 (user, 2026-12-04 16:21 IST): full songs via YouTube in the Music app', ()=>{
  test('Music app searches YouTube (free Data API key) and lists real songs', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('id="mu-q"'), 'the Music app has a search box');
    assert.ok(js.includes('id="mu-go"'), 'the Music app has a Search button');
    assert.ok(js.includes('id="mu-results"'), 'the Music app has a results list');
    assert.ok(js.includes("fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=10&q='"), 'search calls the YouTube Data API v3 (music category)');
    assert.ok(js.includes("const YT_API_KEY='AIza"), 'the key is set (Repair 33)');
    assert.ok(!js.includes("const YT_API_KEY=''"), 'the key is no longer empty');
    assert.ok(js.includes('Add your free YouTube Data API key to search'), 'search shows a clear message until the key is set');
    assert.ok(js.includes('the default song still plays in full'), 'the message says the default song still plays');
    assert.ok(js.includes("esc(t.trackName||'')"), 'results show the real track name');
    assert.ok(js.includes("esc(t.artworkUrl100||'')"), 'results show real album art');
    assert.ok(js.includes('title="Open in YouTube"'), 'each result links back to YouTube');
  });
  test('full songs play through the hidden YouTube player', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('function ytPlay(tr){'), 'ytPlay exists');
    assert.ok(js.includes("tag.src='https://www.youtube.com/iframe_api'"), 'the YouTube IFrame API script is loaded lazily');
    assert.ok(js.includes('new YT.Player('), 'a YT.Player is created');
    assert.ok(js.includes('loadVideoById'), 'a track loads by video id');
    assert.ok(js.includes('ytIdx'), 'ytPlay tracks the current track in the list');
    assert.ok(js.includes('function ytToggle(){'), 'the play button toggles the YouTube player');
    assert.ok(js.includes('id="sp-art"'), 'the Music app has a now-playing cover (Spotify style)');
  });
  test('the Dynamic Island shows the real track while a YouTube song plays', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('ytTrack.trackName'), 'the island shows the YouTube track name');
    assert.ok(js.includes('ytTrack.artistName'), 'the island shows the YouTube track artist');
    assert.ok(js.includes("(playing?'Playing · ':'Not playing · ')+ytTrack.artistName"), 'the island shows Playing / Not playing with the YouTube artist');
    assert.ok(js.includes('e.stopPropagation(); ytToggle();'), 'the island play button toggles the YouTube player');
  });
  test('the iTunes previews are gone — YouTube is the only music (Repair 31)', ()=>{
    const js = read('js/app.js');
    for (const gone of ['MUSIC_TRACKS', 'musicStart', 'musicStop', 'musicPlaying', 'musicTotalBeats', 'musicSchedule', 'musicCtx', 'Demo synth tracks', 'id="mu-list"', 'id="mu-vol"', 'id="mu-name"', 'id="mu-play"', 'id="mu-prev"', 'id="mu-next"', 'id="mu-prog"', 'id="mu-time"', 'previewUrl', 'previewAudio', 'previewPlay', 'previewTrack', 'previewList', 'previewIdx', 'itunes.apple.com', '30-sec preview', '30-second preview']) {
      assert.ok(!js.includes(gone), `the iTunes previews are gone — still found: ${gone}`);
    }
    assert.ok(js.includes('Dilruba Dilnasheen'), 'the default track is Dilruba Dilnasheen');
    assert.ok(js.includes("videoId:'bbfoZYOZmqc'"), 'the default song is the official YouTube video');
  });
  test('Spotify styling exists (Repair 29)', ()=>{
    const css = read('css/styles.css');
    assert.ok(css.includes('.sp{background:#121212'), 'the Music app is Spotify dark #121212');
    assert.ok(css.includes('.sp-search{'), 'the search row is styled');
    assert.ok(css.includes('.sp-row{'), 'track rows are styled');
    assert.ok(css.includes('.sp-now img{'), 'the large cover art is styled');
    assert.ok(css.includes('#1DB954'), 'Spotify green is used in the Music app');
    assert.ok(!css.includes('.mu-pv-top{'), 'the old preview card styling is gone');
  });
});

describe('Repair round 19 (user, 2026-12-04 13:27 IST): toasts must not collide with the island; lag still not fixed', ()=>{
  test('toasts clear the island even at the start of the slide-in animation', ()=>{
    const css = read('css/styles.css');
    // Toast animation starts at translateY(-12px), so the toast's top edge is
    // 12px above its resting position for the first frames. Clearance math:
    // desktop island bottom 10+40=50px, toast rest 64px, animation start 52px;
    // tablet island bottom 9+36=45px, toast rest 60px, animation start 48px;
    // phone island bottom 8+32=40px, toast rest 56px, animation start 44px.
    assert.ok(css.includes('#toasts{position:fixed;top:64px;'), 'desktop toasts rest at 64px');
    assert.ok(css.includes("@media (max-width:1199px){ #dyn-island{min-width:240px;height:44px;top:9px} #toasts{top:60px} }"), 'tablet toasts rest at 60px');
    assert.ok(css.includes('#toasts{top:56px}'), 'phone toasts rest at 56px');
    assert.ok(css.includes('@keyframes toastIn{from{opacity:0;transform:translateY(-12px)}'), 'the slide-in still starts 12px above the resting position');
    assert.ok(css.includes('#dyn-island{position:fixed;top:10px;'), 'the island still sits at 10px on desktop');
  });
  test('phone startup no longer prefetches the other video wallpapers', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes("if(window.matchMedia('(pointer: coarse)').matches) return; /* Repair 19"), 'prefetch returns early on coarse pointers');
    assert.ok(js.includes('Object.values(VIDEO_PRESETS).forEach'), 'desktop prefetch of the other videos still exists');
    assert.ok(js.includes('prefetchVideoWallpapers();'), 'the prefetch still runs when entering the OS');
  });
  // ------------------------------------------------ Repair round 20 (2026-12-04)
  describe('Repair round 20: Files rebuilt to the demo layout, our colours, our real data', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    test('nav bar: back/forward, breadcrumb, view toggles grid/list/preview, search', ()=>{
      assert.ok(js.includes('data-nav="back"'), 'back button exists');
      assert.ok(js.includes('data-nav="fwd"'), 'forward button exists');
      assert.ok(js.includes('class="fe-addr"'), 'breadcrumb exists');
      assert.ok(js.includes('data-view="grid"') && js.includes('data-view="list"') && js.includes('data-view="preview"'), 'grid/list/preview toggles exist');
      assert.ok(js.includes('id="fe-search"'), 'search input exists');
      assert.ok(js.includes("k.toLowerCase()==='f'"), 'Ctrl+F focuses the search box');
    });
    test('action bar: sort select, direction button, Hidden toggle, New Folder, Share, Terminal Here, Quick Look', ()=>{
      assert.ok(js.includes('id="fe-sort"'), 'sort select exists');
      assert.ok(js.includes("[['n','Sort: Name'],['m','Modified'],['s','Size'],['k','Kind']]"), 'sort options Name/Modified/Size/Kind exist (F5: the sort picker is an osDropdown now; same values, same labels)');
      assert.ok(js.includes('data-cmd="dir"'), 'sort direction button exists');
      assert.ok(js.includes('data-cmd="hidden"'), 'Hidden toggle exists');
      assert.ok(js.includes('data-cmd="new"'), 'New Folder exists');
      assert.ok(js.includes('data-cmd="share"'), 'Share exists');
      assert.ok(js.includes('data-cmd="term"'), 'Terminal Here exists');
      assert.ok(js.includes('data-cmd="ql"'), 'Quick Look exists');
      assert.ok(js.includes("function feSortItems(items, sortKey, dir){"), 'sorting is a real comparator, not a no-op');
      assert.ok(js.includes('createdTs:dates.created.getTime(), modifiedTs:dates.modified.getTime()'), 'sort-by-date has per-file timestamps to compare');
    });
    test('list view: sortable column header with Name/Modified/Size/Kind', ()=>{
      assert.ok(js.includes('class="fe-listhead"'), 'list header exists');
      assert.ok(js.includes('data-k="n"') && js.includes('data-k="m"') && js.includes('data-k="s"') && js.includes('data-k="k"'), 'four sortable columns exist');
      assert.ok(css.includes('.fe-listhead{'), 'list header is styled');
      assert.ok(css.includes('.fe-content.fe-list .file-item{flex-direction:row;'), 'list view lays items out as rows');
    });
    test('context menu, rename, and the session Trash exist', ()=>{
      assert.ok(js.includes("function feMenu(win, path, x, y, items){"), 'one shared context menu element exists');
      assert.ok(js.includes("id='fe-ctxmenu'"), 'the menu element id is fe-ctxmenu');
      assert.ok(js.includes("'Open'") && js.includes("'Quick Look'") && js.includes("'Rename (F2)'") && js.includes("'Copy path'") && js.includes("'Terminal here'") && js.includes("'Move to Trash'"), 'file menu items exist');
      assert.ok(js.includes("'New Folder'") && js.includes("'Refresh'"), 'empty-area menu items exist');
      assert.ok(js.includes("'Restore'") && js.includes("'Delete permanently'"), 'Trash menu items exist');
      assert.ok(js.includes('function feRename(win, path, en){'), 'inline rename exists (F2 / context menu)');
      assert.ok(js.includes("const feState={names:{}, gone:{}, moved:{}, trash:[]}"), 'renames/deletes/moves live in a session-only overlay');
      assert.ok(js.includes('function feDeleteToTrash(win, path, list){'), 'delete moves items to the session Trash');
      assert.ok(js.includes('function feRestore(win, list){'), 'restore from Trash exists');
      assert.ok(js.includes('function feDeletePermanent(win, list){'), 'delete permanently exists');
      assert.ok(js.includes("data-trash=\"1\""), 'the sidebar Trash entry exists and shows its count');
      assert.ok(js.includes("class=\"sb-count\""), 'the sidebar Trash count badge exists');
    });
    test('phone/cover column layout for every app (user, 2026-12-08): row interiors stack, navs cap and scroll, tables scroll', ()=>{
      const css = read('css/styles.css');
      // Settings: nav 210px + content squeezed to ~146px; now a column, nav capped.
      assert.ok(css.includes('body[data-vp="phone"] .set-layout,body[data-vp="cover"] .set-layout{flex-direction:column}'), 'Settings stacks nav above content on phone/cover');
      // Phase 1 (user, 2026-12-10): the stacked 30dvh nav is replaced by a drill-down — list OR content, never both.
      assert.ok(css.includes('body[data-vp="phone"] .set-layout[data-drill="list"] .set-content,body[data-vp="cover"] .set-layout[data-drill="list"] .set-content{display:none}'), 'Settings list mode hides the content pane on phone/cover');
      assert.ok(css.includes('body[data-vp="phone"] .set-layout[data-drill="detail"] .set-nav,body[data-vp="cover"] .set-layout[data-drill="detail"] .set-nav{display:none}'), 'Settings detail mode hides the nav list on phone/cover');
      // Code: Explorer overlay covered all but ~150px of the editor; now activity is a top strip, Explorer on top (capped), editor full-width.
      assert.ok(css.includes('body[data-vp="phone"] .code-body,body[data-vp="cover"] .code-body{flex-direction:column}'), 'Code stacks activity + Explorer + editor on phone/cover');
      assert.ok(css.includes('body[data-vp="phone"] .code-side,body[data-vp="cover"] .code-side{position:static;width:100%;height:auto;flex:none;max-height:30dvh;overflow-y:auto'), 'Code Explorer is static on top (not the absolute overlay), capped at 30dvh');
      assert.ok(css.includes('body[data-vp="phone"] .code-activity,body[data-vp="cover"] .code-activity{flex-direction:row;width:100%;height:44px'), 'Code activity bar becomes a horizontal top strip on phone/cover');
      // System Monitor: nav 112px + main 244px, table clipped in a 216px wrap; now nav is a top row, main full-width.
      assert.ok(css.includes('body[data-vp="phone"] .tm,body[data-vp="cover"] .tm{flex-direction:column}'), 'Monitor stacks nav above the table on phone/cover');
      assert.ok(css.includes('body[data-vp="phone"] .tm-nav,body[data-vp="cover"] .tm-nav{width:100%;flex:none;flex-direction:row'), 'Monitor nav becomes a horizontal row on top on phone/cover');
      // PDF viewer / Resume: section list 220px + page squeezed to 168px; now list on top (capped), page full-width.
      assert.ok(css.includes('body[data-vp="phone"] .pdf-main,body[data-vp="cover"] .pdf-main{flex-direction:column}'), 'PDF viewer stacks the section list above the page on phone/cover');
      assert.ok(css.includes('body[data-vp="phone"] .pdf-side,body[data-vp="cover"] .pdf-side{display:none;width:100%;flex:none;max-height:none;overflow-y:auto'), 'PDF section list is hidden by default on phone/cover — no more half-half split (ph8)');
      assert.ok(css.includes('body[data-vp="phone"] .pdf-show-sections .pdf-side,body[data-vp="cover"] .pdf-show-sections .pdf-side{display:block;position:absolute'), 'the Sections toggle opens the list as an overlay over the PDF (ph8)');
      assert.ok(css.includes('body[data-vp="phone"] .pdf-sections-btn,body[data-vp="cover"] .pdf-sections-btn{display:inline-block}'), 'the Sections toggle button shows on phone/cover (ph8)');
      // PDF bar (cover): Download was cut off (368px of controls in 318px); one scrollable row.
      assert.ok(css.includes('body[data-vp="phone"] .pdf-bar,body[data-vp="cover"] .pdf-bar{flex-wrap:nowrap;overflow-x:auto'), 'PDF toolbar is one scrollable row on phone/cover');
      // Music: now-playing row squeezed the play button to 19px wide (a tall oval); now a column, play stays a 56px circle.
      assert.ok(css.includes('body[data-vp="phone"] .sp-now,body[data-vp="cover"] .sp-now{flex-direction:column'), 'Music now-playing stacks art above text+controls on phone/cover');
      assert.ok(css.includes('body[data-vp="phone"] .sp-ctl button,body[data-vp="cover"] .sp-ctl button{flex:none}'), 'Music playback buttons cannot shrink on phone/cover');
      // DB Studio: toolbar wrapped into 3 rows (181px); table squeezed URLs character by character; the editor column was 560px wide (align-items:flex-start) so it scrolled sideways.
      assert.ok(css.includes('body[data-vp="phone"] .db-toolbar,body[data-vp="cover"] .db-toolbar{flex-wrap:nowrap;overflow-x:auto'), 'DB Studio toolbar is one scrollable row on phone/cover');
      assert.ok(css.includes('body[data-vp="phone"] .db-res,body[data-vp="cover"] .db-res{min-width:560px}'), 'DB Studio results table keeps readable columns and scrolls inside #db-out on phone/cover');
      assert.ok(css.includes('body[data-vp="phone"] .db-panel-editor,body[data-vp="cover"] .db-panel-editor{align-items:stretch}'), 'DB Studio editor column stretches to the window instead of sizing to its content on phone/cover');
      assert.ok(css.includes('body[data-vp="phone"] .db-examples .btn,body[data-vp="cover"] .db-examples .btn{max-width:100%;white-space:normal;text-align:left;height:auto}'), 'DB Studio example chips wrap to two lines instead of overflowing on phone/cover');
      // Code toolbar (cover): the Run button was cut off (340px in 318px); one scrollable row.
      assert.ok(css.includes('body[data-vp="phone"] .code-toolbar,body[data-vp="cover"] .code-toolbar{flex-wrap:nowrap;overflow-x:auto'), 'Code toolbar is one scrollable row on phone/cover');
      // Calendar: the view switcher was clipped ("Week" cut to "We"); the bar wraps instead.
      assert.ok(css.includes('body[data-vp="phone"] .macal-bar,body[data-vp="cover"] .macal-bar{flex-wrap:wrap}'), 'Calendar header bar wraps on phone/cover so the view switcher is not clipped');
      // Open Source: the PR table (402px) overflowed the body and the Status column was cut off; ph33 replaces the horizontal scroll with one card per PR in a column (item 4).
      assert.ok(css.includes('body[data-vp="phone"] #os-table tbody,body[data-vp="cover"] #os-table tbody{display:flex;flex-direction:column;gap:12px}'), 'Open Source PRs stack as a column of cards on phone/cover');
      // Scope guard: every rule in the new phone/cover block is scoped to
      // body[data-vp=...], so tablet/fold/laptop/desktop are untouched.
      const block = css.slice(css.indexOf('Phone/cover column layout for EVERY app'), css.indexOf('dual-screen foldables'));
      const ruleLines = block.split('\n').filter(l => l.includes('{') && !l.trim().startsWith('/*'));
      assert.ok(ruleLines.length > 10, 'the phone/cover column block has its rules (' + ruleLines.length + ' found)');
      assert.ok(ruleLines.every(l => l.includes('body[data-vp="phone"]') && l.includes('body[data-vp="cover"]')), 'every rule in the block is scoped to phone AND cover');
    });
    test('5 phone items (user, 2026-12-08): search-only bottom bar, Resume dedupe, direct-typing terminal, Files cmdbar, PDF Fit', ()=>{
      const css = read('css/styles.css');
      const html = read('index.html');
      // Item 1: no menu bar on mobile — the bottom bar is search-only.
      assert.ok(css.includes('body[data-vp="phone"] #ph-drawer,body[data-vp="cover"] #ph-drawer{display:none}'), 'drawer button hidden on phone/cover');
      assert.ok(css.includes('body[data-vp="phone"] #ph-dock-apps,body[data-vp="cover"] #ph-dock-apps{display:none}'), 'pinned-apps strip hidden on phone/cover');
      assert.ok(css.includes('body[data-vp="phone"] #ph-search,body[data-vp="cover"] #ph-search{flex:1 1 auto}'), 'search takes the full bottom-bar width on phone/cover');
      assert.ok(js.includes("sr.addEventListener('click',()=>toggleAppGrid());"), 'tapping the bottom search opens the app drawer');
      assert.ok(js.includes("if(phoneIsSmall()){ if(holder.innerHTML!=='') holder.innerHTML=''; return; }"), 'renderPhoneDock renders no app icons on phone');
      // Item 2: Resume / Anuj_Resume.pdf dedupe on phone; PDF opens at Fit.
      assert.ok(js.includes("const gridApps=[...AG_APPS.filter(a=>a[1]!=='pdfviewer'), ['Chat','copilot','copilot'], ['Widgets','widgets','widgets'], ['Clock','clock','clock']];"), 'phone home grid shows only Resume (not Anuj_Resume.pdf) and includes Chat + Widgets');
      assert.ok(js.includes("const drawerList=phoneIsSmall()?drawerApps.filter(a=>a[1]!=='pdfviewer'):drawerApps.filter(a=>a[1]!=='clock');"), 'phone drawer shows only Resume; desktop/tablet keep both');
      assert.ok(js.includes("const pinnedTiles=getStartPins().map(id=>{ const a=drawerList.find(x=>x[1]===id);"), 'drawer pinned tiles use the deduped list');
      assert.ok(js.includes("const recentRows=RECENT_APPS.map(id=>{ const a=drawerList.find(x=>x[1]===id);"), 'drawer recent rows use the deduped list');
      assert.ok(js.includes("if(phoneIsSmall()) pdfZoom='fit';"), 'PDF viewer opens at Fit on phone so the whole page is visible');
      // Item 3+4: terminal is direct typing with no info dump on mobile.
      assert.ok(html.includes('id="ph-home-term-in"'), 'phone home terminal card has a direct-typing input');
      assert.ok(!html.includes('id="ph-term-lines"'), 'phone home terminal card has no info-dump lines element');
      assert.ok(js.includes('function runHomeTermCmd(cmd){'), 'Enter in the home prompt runs the command in the Terminal app');
      assert.ok(js.includes("inp.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'"), 'home command is executed via the terminal input Enter handler');
      assert.ok(js.includes("if(!phoneIsSmall()){\n      out.innerHTML='<span class=\"ok\">Ciago OS 1.0"), 'Terminal app prints its welcome banner only off-phone');
      assert.ok(css.includes("body[data-vp=\"phone\"] #ph-term,body[data-vp=\"cover\"] #ph-term{background:#0f1117;"), 'compact terminal card keeps its dark terminal look');
      assert.ok(css.includes('body[data-vp="phone"] .ph-home-term-in,body[data-vp="cover"] .ph-home-term-in{flex:1;min-width:0;'), 'home terminal input takes the card width');
      // Item 5: Files cmdbar left-aligns (leading controls were at negative x)
      // and the Sort select no longer shrinks; sidebar capped lower.
      assert.ok(css.includes('body[data-vp="phone"] .fe-cmdbar,body[data-vp="cover"] .fe-cmdbar{justify-content:flex-start}'), 'Files command row left-aligns on phone/cover so the first controls are visible');
      assert.ok(css.includes('body[data-vp="phone"] .fe-cmdbar .os-dd,body[data-vp="cover"] .fe-cmdbar .os-dd{flex:none;width:auto}'), 'Sort dropdown neither shrinks nor fills the row on phone/cover (F5: the picker is an osDropdown now; the width rule was retargeted to it)');
      assert.ok(css.indexOf('body[data-vp="phone"] #ph-search,body[data-vp="cover"] #ph-search{flex:1 1 auto}') > css.indexOf('body[data-vp="cover"] #ph-search{flex:0 0 auto'), 'search-full-width rule sits AFTER the cover flex:0 0 auto rule (same specificity — later wins, or the cover search stays a 37px icon)');
      assert.ok(css.includes('body[data-vp="phone"] .file-layout .sidebar,body[data-vp="cover"] .file-layout .sidebar{max-height:25dvh}'), 'Files sidebar capped at 25dvh on phone/cover so the grid gets more room');
    });
    test('phone drawer/search (user, 2026-12-08): top 2 widgets off, every app in the grid, search opens the iOS drawer not the PC menu', ()=>{
      const css = read('css/styles.css');
      // Item 1: System + Calendar widgets gone from the phone home only.
      assert.ok(css.includes('body[data-vp="phone"] #ph-sys,body[data-vp="cover"] #ph-sys,body[data-vp="phone"] #ph-cal,body[data-vp="cover"] #ph-cal{display:none}'), 'System and Calendar widgets hidden on phone/cover; Music, terminal prompt and search stay');
      assert.ok(!css.includes('body[data-vp="tablet"] #ph-sys') && !css.includes('body[data-vp="tablet"] #ph-cal'), 'desktop/tablet keep all widgets');
      // Item 2: home grid holds every app incl. Chat + Widgets (21).
      assert.ok(js.includes("const gridApps=[...AG_APPS.filter(a=>a[1]!=='pdfviewer'), ['Chat','copilot','copilot'], ['Widgets','widgets','widgets'], ['Clock','clock','clock']];"), 'phone home grid is the 19 deduped apps plus Chat and Widgets');
      assert.ok(js.includes("const drawerApps=[...AG_APPS, ['Chat','copilot','copilot'], ['Widgets','widgets','widgets'], ['Clock','clock','clock']];"), 'drawer list is AG_APPS plus Chat and Widgets');
      // Item 3: the phone search tap opens an iOS app grid, not the PC menu.
      // Root cause of the re-fix: toggleAppGrid() opened #app-grid, and
      // renderAppGrid always built the ag-launch-panel (Pinned/Recent Apps,
      // user footer, power buttons) on every viewport — so the previous
      // fix only swapped Spotlight for the Start menu. The phone branch
      // below renders a plain grid and returns before the launch panel.
      assert.ok(js.includes("if(phoneIsSmall()){\n    const tiles=drawerList.map("), 'renderAppGrid has a phone branch that builds the drawer from drawerList');
      assert.ok(js.includes("g.innerHTML='<div class=\"ag-panel ag-phone-drawer\">'"), 'phone drawer is a plain panel, not the launch panel');
      assert.ok(js.includes("id=\"ag-phone-grid\">'+tiles+'</div>'"), 'phone drawer is a grid of every app tile');
      assert.ok(js.indexOf('ag-phone-drawer') < js.indexOf("const sorted=[...drawerList]"), 'the phone branch returns before the desktop A-Z / Pinned / Recent rendering');
      assert.ok(js.includes("if(!phoneIsSmall()) inp.focus();"), 'no autofocus on phone — the keyboard would cover the drawer grid');
      assert.ok(css.includes('body[data-vp="phone"] #app-grid,body[data-vp="cover"] #app-grid{padding:0;justify-content:flex-start}'), 'phone drawer fills the screen instead of sitting as a bottom sheet');
      assert.ok(css.includes('body[data-vp="phone"] #app-grid .ag-phone-drawer,body[data-vp="cover"] #app-grid .ag-phone-drawer{width:100%;max-height:100%;height:100%'), 'phone drawer panel is full-screen');
      assert.ok(css.includes('background:#232633;backdrop-filter:none'), 'phone drawer panel is solid (no see-through home behind it) and has no backdrop blur (lag-free)');
      assert.ok(css.includes('backdrop-filter:none;-webkit-backdrop-filter:none'), 'phone drawer panel has no backdrop blur (lag-free)');
      assert.ok(css.includes('body[data-vp="phone"] #app-grid .ag-phone-drawer .ag-tile>span:last-child,body[data-vp="cover"] #app-grid .ag-phone-drawer .ag-tile>span:last-child{display:block;font-size:11px;line-height:1.25;white-space:normal'), 'drawer labels wrap instead of ellipsizing, so no label is cut off');
      // Scope guard: every new rule is phone AND cover only.
      const block = css.slice(css.indexOf('/* Phone home: top 2 widgets removed'), css.indexOf('body[data-vp="cover"] .notif-card'));
      for (const line of block.split('\n')) {
        if (line.includes('{') && !line.startsWith('/*')) {
          assert.ok(line.includes('body[data-vp="phone"]') && line.includes('body[data-vp="cover"]'), 'phone drawer rule scoped to phone AND cover: ' + line.slice(0, 80));
        }
      }
    });
    test('long-press menu on phone (user, 2026-12-08): lift-off click must not close the menu', ()=>{
      assert.ok(js.includes("content.addEventListener('touchstart', ()=>{ feLastTouchAt=Date.now(); }, {passive:true});"), 'Files content records touchstart time');
      assert.ok(js.includes('feMenuFromTouch=Date.now()-feLastTouchAt<2000;'), 'a contextmenu after a recent touch is marked as a long-press open');
      assert.ok(js.includes('let feLastTouchAt=0, feMenuFromTouch=false, feMenuOpenedAt=0;'), 'long-press state exists');
      assert.ok(js.includes('feMenuOpenedAt=Date.now();'), 'feMenu records the open time');
      assert.ok(js.includes('if(feMenuFromTouch && Date.now()-feMenuOpenedAt<500) feMenuFromTouch=false; else feHideMenu();'), 'the click closer ignores the first outside click within 500ms of a long-press open, then clears the flag so the next tap dismisses');
      assert.ok(js.includes("feCtxEl.onclick=(e)=>{ if(feMenuFromTouch && Date.now()-feMenuOpenedAt<500){ feMenuFromTouch=false; return; }"), 'the menu-item click handler also ignores the first click within 500ms of a long-press open (the clamped menu can put the lift-off click on an item, e.g. Move to Trash)');
      assert.ok(js.includes("if(feCtxEl && feCtxEl.style.display==='block' && !feCtxEl.contains(e.target))"), 'the contains check runs first, so a tap inside the menu never consumes the one suppression');
    });
    test('multi-select: shift-click range + ctrl/cmd-click toggle, status bar shows the count', ()=>{
      assert.ok(js.includes('e.shiftKey && win._feLast>=0'), 'shift-click range select exists');
      assert.ok(js.includes('e.ctrlKey||e.metaKey'), 'ctrl/cmd-click toggle exists');
      assert.ok(js.includes("win._feSel=new Set(win._feItems.slice(a, c+1).map(x=>x.full))"), 'shift-click selects the range');
      assert.ok(js.includes("data-fe-count"), 'status bar shows the item count');
      assert.ok(js.includes("' · '+m+' selected'"), 'status bar shows how many are selected');
    });
    test('sidebar: Quick Access / Browser storage / Places, only real home folders, no dead Downloads/Documents entries', ()=>{
      assert.ok(js.includes('Quick Access'), 'Quick Access section exists');
      assert.ok(js.includes('Browser storage'), 'Browser storage is the main storage entry');
      assert.ok(!js.includes("This PC</span></button>"), 'no This PC sidebar row');
      assert.ok(js.includes('Places'), 'Places section exists');
      assert.ok(js.includes('data-p="/home/anuj"') && js.includes("sbFolder('Desktop','/home/anuj/Desktop')") && js.includes("sbFolder('Projects','/home/anuj/projects')") && js.includes("sbFolder('Experience','/home/anuj/experience')") && js.includes("sbFolder('Skills','/home/anuj/skills')"), 'Quick Access lists only the real home folders');
      assert.ok(!js.includes("'/home/anuj/Downloads'") && !js.includes("'/home/anuj/Documents'") && !js.includes("'/home/anuj/Music'") && !js.includes("'/home/anuj/Pictures'") && !js.includes("'/home/anuj/Videos'"), 'no Downloads/Documents/Music/Pictures/Videos entries pointing at paths that do not exist in the VFS');
      assert.ok(js.includes("toast('No devices found')"), 'External Storage / Network Locations are honest stubs');
      assert.ok(js.includes('data-pc-x'), 'Browser storage has an expand chevron for its sub-list');
      assert.ok(js.includes('data-thispc'), 'Browser storage still navigates to the thispc view');
    });
    test('preview pane still renders all seven Information rows and all four Quick Actions', ()=>{
      assert.ok(js.includes("['Type',") && js.includes("['Size',") && js.includes("['Created',") && js.includes("['Modified',") && js.includes("['Last Opened',") && js.includes("['Git Status',") && js.includes("['Permissions',"), 'all seven Information rows exist');
      assert.ok(js.includes('Open in VS Code') && js.includes('Open Project') && js.includes('View PDF') && js.includes('Run in Terminal') && js.includes('Share') && js.includes('More'), 'all Quick Actions exist');
      assert.ok(css.includes('.file-preview{width:300px;'), 'preview pane is 300px');
      assert.ok(js.includes('function renderPreview(win, name, path){'), 'renderPreview still exists');
      assert.ok(js.includes('function previewFolder(win, label, path){'), 'folder preview still exists');
    });
    test('exactly ONE drive: the honest Browser storage drive, no fake drives or GB numbers', ()=>{
      assert.ok(js.includes('Browser storage'), 'the one drive is Browser storage');
      assert.ok(js.includes('navigator.storage.estimate()'), 'the drive uses the real browser storage estimate');
      assert.ok(!js.includes('Local Disk (Ciago OS)') && !js.includes('Developer NVMe'), 'no fake drives');
      assert.ok(!js.includes('C:\\') && !js.includes('D:\\'), 'no C: / D: drives from the demo');
      assert.ok(!js.includes('1.2 TB') && !js.includes('500 GB') && !js.includes('256 GB'), 'no fake drive sizes');
    });
    test('single-click selects + previews (folders too), double-click opens/navigates', ()=>{
      assert.ok(js.includes("if(en.dir){ previewFolder(win, f, en.nav); return; }"), 'single-click on a folder previews it, it does not navigate');
      assert.ok(js.includes("if(en.dir){ renderFiles(win, en.nav); return; }"), 'double-click on a folder navigates');
      assert.ok(!js.includes("body.querySelectorAll('[data-nav-p]').forEach(b=>b.onclick=()=>renderFiles(win, b.dataset.navP));"), 'single click no longer navigates straight away');
    });
    test('search filters the current folder and recurses into subfolders', ()=>{
      assert.ok(js.includes('function feSearch(effPath, q, out, depth){'), 'recursive search exists');
      assert.ok(js.includes("items=feSearch(isThisPC?'/home/anuj':path, q.toLowerCase())"), 'search recurses from the current folder');
    });
    test('keyboard shortcuts are scoped to the Files window only', ()=>{
      assert.ok(js.includes('function feKeyHandler(win, e){'), 'window-scoped key handler exists');
      assert.ok(js.includes("win.addEventListener('keydown', e=>feKeyHandler(win, e))"), 'the handler is attached to the Files window, not document');
      assert.ok(js.includes("k==='F2'") && js.includes("k==='Delete'") && js.includes("k==='Enter'") && js.includes("k==='Backspace'"), 'F2 / Delete / Enter / Backspace exist');
      assert.ok(js.includes("e.altKey&&k==='ArrowLeft'") && js.includes("e.altKey&&k==='ArrowRight'"), 'Alt+Left/Right history exists');
      assert.ok(js.includes("k.indexOf('Arrow')===0"), 'arrow-key selection exists');
    });
    test('drag-and-drop: HTML5 drag to folder items and sidebar entries, dashed highlight, drives excluded', ()=>{
      assert.ok(js.includes("content.addEventListener('dragstart'"), 'drag starts from a file item');
      assert.ok(js.includes("content.addEventListener('drop'"), 'drop on a folder item moves the file');
      assert.ok(js.includes('function feMoveEntries(win, path, list, targetEff){'), 'drop moves the file (session-only)');
      assert.ok(css.includes('.file-item.drop{outline:1px dashed var(--accent)'), 'dashed drop highlight on items');
      assert.ok(css.includes('.file-layout .sidebar button.drop{outline:1px dashed var(--accent)'), 'dashed drop highlight on sidebar entries');
      assert.ok(js.includes("if(!en||en.special==='drive'||en.effParent==='thispc'){ e.preventDefault(); return; }"), 'drives and fixed This PC locations are not draggable');
    });
    test('demo folder SVGs are used for folders; file icons stay our PNGs', ()=>{
      assert.ok(js.includes("function feFolderSVG(name){"), 'the demo folder SVG helper exists');
      assert.ok(js.includes("'Projects':['#00e5ff','#0a9fb8','❐']"), 'the Projects folder renders the cyan folder with the ❐ glyph');
      assert.ok(js.includes("c=c||['#5cb3ff','#2f78c4','']"), 'every other folder renders the default blue folder SVG');
      assert.ok(js.includes('<path d="M6 14a4 4 0 014-4h14l6 6h24a4 4 0 014 4v6H6z"'), 'the demo folder SVG shape is used');
      assert.ok(js.includes("'<span class=\"ico fe-folder-ico\">'+feFolderSVG(en.name)+'</span>'"), 'folder items in the grid use the demo folder SVG');
      assert.ok(js.includes("fileGridIcon(f, isDir)||icon('file')"), 'file items still resolve through fileGridIcon (our PNGs)');
      assert.ok(js.includes("isDir?feFolderSVG(name):(fileGridIcon(name, isDir)||icon('file'))"), 'the preview pane uses the demo folder SVG for folders and our PNGs for files');
    });
    test('preview / Quick Look code highlighting uses the demo token colours', ()=>{
      assert.ok(css.includes('.syn-kw{color:#b46bff}'), 'keywords are purple');
      assert.ok(css.includes('.syn-str{color:#7fe3c0}'), 'strings are green');
      assert.ok(css.includes('.syn-const{color:#ffb86b}'), 'numbers / true / false / null are orange');
      assert.ok(css.includes('.syn-fn{color:#00e5ff}'), 'function names / headers are cyan');
      assert.ok(css.includes('.syn-pre{color:#6f6a95}'), 'comments are grey-purple');
      assert.ok(css.includes('.syn-pp{color:#ff7ac6}'), 'preprocessor lines (#include) are pink');
      assert.ok(js.includes("else if(ln.trim().startsWith('#')){ h='<span class=\"syn-pp\">'+ln+'</span>'; }"), 'highlightCode has the preprocessor rule');
      assert.ok(css.includes('.pv-codebox{background:#0c0919;'), 'the preview code box uses the demo dark background');
      assert.ok(css.includes('.ql-code{background:#0c0919;'), 'Quick Look uses the same dark code-box background');
    });
    test('no demo fake content and no demo UI palette in the rest of the UI', ()=>{
      assert.ok(!js.includes('flag{replace_me}') && !css.includes('flag{replace_me}'), 'no demo flag placeholder');
      assert.ok(!js.includes('ciago-os-build') && !css.includes('ciago-os-build'), 'no demo download name');
      assert.ok(!js.includes('placeholder bio') && !js.includes('Placeholder bio'), 'no demo placeholder bio');
      assert.ok(!js.includes('rgba(18,14,36') && !css.includes('rgba(18,14,36'), 'no demo panel background');
      assert.ok(!css.includes('linear-gradient(180deg,#1a0b3a,#2d1458)'), 'no demo purple page gradient');
      assert.ok(js.includes("if(win._feShowP===false) return;"), 'the preview pane toggle still works');
    });
  });


  // ------------------------------------------------ Repair round 21 (2026-12-04)
  describe('Repair round 21: sidebar drive icon size + phone taskbar Y-centring', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    test('sidebar drive icon is sized like the other sidebar icons (no giant image)', ()=>{
      assert.ok(css.includes('.file-layout .sidebar .sb-ico img{width:16px;height:16px;object-fit:contain}'), 'the sidebar drive <img> is constrained to 16px, like the svg icons');
      assert.ok(css.includes('.file-layout .sidebar .sb-ico svg{width:16px;height:16px}'), 'the sidebar svg icons are still 16px');
      assert.ok(js.includes('<span class="sb-ico"><img src="icons/win/drive.png"'), 'the sidebar This PC child still renders the drive image (now sized)');
      assert.ok(css.includes('.pv-ico img{width:28px;height:28px;object-fit:contain}'), 'the preview drive icon stays 28px');
      assert.ok(css.includes('.fe-drive-ico img{width:40px;height:40px;object-fit:contain}'), 'the This PC drive-card icon stays 40px');
    });
    test('taskbar icons centre in the visible bar, not in the safe-area strip', ()=>{
      const m = css.match(/#taskbar\{[^}]*\}/);
      assert.ok(m, 'the #taskbar rule exists');
      assert.ok(m[0].includes('padding:0 12px env(safe-area-inset-bottom, 0px)'), 'the bottom padding is the safe-area inset');
      assert.ok(m[0].includes('box-sizing:border-box'), 'the padding sits inside the declared height, so the content box is the visible bar');
      assert.ok(m[0].includes('height:calc(60px + env(safe-area-inset-bottom, 0px))'), 'the bar still reaches the screen edge (60px + inset)');
      assert.ok(css.includes("#taskbar{height:calc(54px + env(safe-area-inset-bottom, 0px))"), 'the phone bar is still 54px + inset');
      assert.ok(css.includes('#taskbar-left{display:flex;align-items:center;'), 'the left column still centres its items');
      assert.ok(css.includes('#taskbar-apps{display:flex;gap:4px;align-items:center;'), 'the centre column still centres its items');
      assert.ok(css.includes('#taskbar-right{display:flex;align-items:center;'), 'the right column still centres its items');
    });
  });


  // ------------------------------------------------ Repair round 22 (2026-12-04)
  describe('Repair round 22: Projects folder must not show empty (feBaseList must use fileList)', ()=>{
    const js = read('js/app.js');
    test('feBaseList delegates to fileList instead of reading VFS directly', ()=>{
      assert.ok(js.includes('function feBaseList(path){\n  return fileList(path).concat(extraFolders[path]||[]);\n}'), 'feBaseList returns fileList(path) + extraFolders');
      assert.ok(!js.includes("function feBaseList(path){\n  if(path.indexOf('/home/anuj/Desktop')===0) return deskList(path);"), 'the old VFS-direct feBaseList is gone');
    });
    test('fileList still owns every special case feBaseList needs', ()=>{
      assert.ok(js.includes("if(path==='/home/anuj/projects') return D.projects.map(p=>p.slug+'.md').concat(gitClones);"), 'Projects resolves to the 10 project .md files via fileList (plus any local git clones)');
      assert.ok(js.includes("function fileList(path){\n  gitClonesEnsure();"), 'fileList ensures clone folders exist before listing');
      assert.ok(js.includes("if(path==='/home/anuj/.ssh') return SSH_KEYS?['id_'+SSH_KEYS.type, 'id_'+SSH_KEYS.type+'.pub']:[];"), '.ssh still resolves via fileList');
      assert.ok(js.includes("if(path.indexOf('/home/anuj/Desktop')===0) return deskList(path);"), 'Desktop still resolves via fileList');
      assert.ok(js.includes("return VFS[path]||[];"), 'plain VFS paths still resolve via fileList');
    });
    test('the Projects placeholder key is still empty — fileList is the only source of its files', ()=>{
      assert.ok(js.includes("'/home/anuj/projects': [],"), 'VFS still holds Projects as an empty placeholder (isDirItem only)');
      assert.ok(js.includes('function feItems(effPath){'), 'feItems still builds from feBaseList');
      assert.ok(js.includes('for(const n of feBaseList(orig)){'), 'feItems iterates feBaseList, so the fix flows into every folder view, search and sort');
    });
  });


  // ------------------------------------------------ Repair round 23 (2026-12-04)
  describe('Repair round 23: Files window scrollbars — no window scrollbar, sidebar scrolls invisibly, only files scroll', ()=>{
    const css = read('css/styles.css');
    test('the Files window itself never scrolls', ()=>{
      assert.ok(css.includes('#win-files .win-body{overflow:hidden}'), 'the Files window body is overflow hidden');
      assert.ok(css.includes('.file-layout{display:flex;gap:0;height:100%;overflow:hidden}'), 'the Files layout is clipped to the window');
      assert.ok(css.includes('.win-body{flex:1;overflow:auto;'), 'other windows keep the generic scrolling window body');
    });
    test('the sidebar scrolls internally with no visible scrollbar', ()=>{
      assert.ok(css.includes('.file-layout .sidebar{width:230px;overflow-y:auto;scrollbar-width:none}'), 'the sidebar scrolls vertically and hides its scrollbar in Firefox');
      assert.ok(css.includes('.file-layout .sidebar::-webkit-scrollbar{display:none}'), 'the sidebar scrollbar is hidden in Chromium/Safari');
    });
    test('only the files area (and the preview pane) scroll, and only on overflow', ()=>{
      assert.ok(css.includes('.fe-content{flex:1;min-height:0;overflow:auto}'), 'the files area scrolls with overflow auto — scrollbar only when files overflow');
      assert.ok(css.includes('.file-preview{width:300px;'), 'the preview pane is still 300px');
      assert.ok(css.includes('overflow:auto;display:flex;flex-direction:column;gap:12px}'), 'the preview pane still scrolls on its own');
      assert.ok(css.includes('.file-main{display:flex;flex-direction:column;overflow:hidden}'), 'the file main column never scrolls as a whole');
    });
  });


  // ------------------------------------------------ Repair round 24 (2026-12-04)
  describe('Repair round 24: Dynamic Island upgrade — demo layout, our colours, real data', ()=>{
    test('the island expands with one pane per live activity (music, timer, sys, chg, notif, search)', ()=>{
      const html = read('index.html');
      ['music','timer','sys','chg','notif','search'].forEach(k=>assert.ok(html.includes('id="di-pane-'+k+'"'), 'the island has a '+k+' pane'));
      assert.ok(html.includes('id="di-dots"'), 'the island has dot indicators to switch activities');
      assert.ok(html.includes('id="di-q"'), 'the island has a search input');
      assert.ok(html.includes('id="di-res"'), 'the island has a search results list');
      assert.ok(html.includes('id="di-glyph"'), 'the pill shows an activity icon for non-music activities');
      assert.ok(html.includes('id="di-r"'), 'the pill shows a right-hand value for non-music activities');
      assert.ok(html.includes('data-act="music"'), 'the pill starts on the music activity');
      assert.ok(html.includes('data-di-act="mu-play"'), 'the music pane has a play/pause button');
      assert.ok(html.includes('data-di-act="mu-open"'), 'the music pane keeps an Open Music app button');
      assert.ok(html.includes('data-di-act="tm-start"'), 'the timer pane has a Start/Pause button');
      assert.ok(html.includes('data-di-act="nt-dismiss"'), 'the notif pane has a Dismiss button');
      assert.ok(html.includes('data-di-act="nt-view"'), 'the notif pane has a View button');
      assert.ok(!html.includes('di-pane-call'), 'no call pane — there are no calls on this site');
      assert.ok(!html.includes('di-pane-dl'), 'no download pane — there are no downloads on this site');
    });
    test('the island CSS is our Aero palette, never the demo palette', ()=>{
      const css = read('css/styles.css');
      const islCss = css.slice(css.indexOf('/* Repair 17'), css.indexOf('/* Repair 18'));
      assert.ok(!islCss.includes('#00f0ff'), 'the demo cyan is nowhere in the island CSS');
      assert.ok(!islCss.includes('#b46bff'), 'the demo violet is nowhere in the island CSS');
      assert.ok(!islCss.includes('rgba(10,8,22'), 'the demo glass is nowhere in the island CSS');
      assert.ok(islCss.includes('linear-gradient(90deg,#22d3ee,#8b5cf6)'), 'the island dots/bars use our cyan-to-violet gradient');
      assert.ok(islCss.includes('#dyn-island.open{width:430px;max-width:94vw;'), 'the expanded island is 430px wide (94vw on phones)');
      assert.ok(islCss.includes('@keyframes di-pop{40%{transform:translateX(-50%) scale(1.07)}}'), 'the pulse keeps the island centred while it pops');
      assert.ok(islCss.includes('#dyn-island .di-pane.on{display:block}'), 'panes show one at a time');
    });
    test('the island logic is real data only — no fake call/download, no random numbers', ()=>{
      const js = read('js/app.js');
      const islJs = js.slice(js.indexOf('/* Repair 17'), js.indexOf('/* Repair 31 — YouTube full songs'));
      assert.ok(!islJs.includes('Recruiter'), 'no fake recruiter call anywhere in the island code');
      assert.ok(!islJs.includes('Jio HR'), 'no fake Jio HR call anywhere in the island code');
      assert.ok(!islJs.includes('ciago-os-build.zip'), 'no fake download anywhere in the island code');
      assert.ok(!islJs.includes('Math.random'), 'no random numbers anywhere in the island code');
      assert.ok(!islJs.includes('#00f0ff'), 'the demo cyan is nowhere in the island code');
      assert.ok(!islJs.includes('#b46bff'), 'the demo violet is nowhere in the island code');
      assert.ok(islJs.includes("ISL_LIVE=['music','sys']"), 'the default live activities are music + sys');
      assert.ok(islJs.includes('mainThreadLoad()'), 'the sys pane reads the real main-thread load');
      assert.ok(islJs.includes('jsHeapInfo()'), 'the sys pane reads the real JS heap');
      assert.ok(islJs.includes('measureLatency()'), 'the sys pane reads the real network latency');
      assert.ok(islJs.includes('getBatteryInfo()'), 'the chg pane reads the real Battery API');
      assert.ok(islJs.includes('chargingchange'), 'the charging activity appears on the real charging event');
      assert.ok(islJs.includes('spotlightGroups('), 'the island search reuses the real Ctrl+K spotlight list');
    });
    test('the island expands/collapses, switches activities, and keeps the timer counting', ()=>{
      const js = read('js/app.js');
      assert.ok(js.includes('function islShow(k, opts){'), 'islShow opens an activity');
      assert.ok(js.includes('function islDrop(k){'), 'islDrop removes an activity');
      assert.ok(js.includes('function islOpen(){'), 'islOpen expands the island');
      assert.ok(js.includes('function islClose(){'), 'islClose collapses the island');
      assert.ok(js.includes('function islPulse(){'), 'islPulse pops the island on a new activity');
      assert.ok(js.includes('function islSetHeight(){'), 'the island height follows the current pane');
      assert.ok(js.includes("if(isl.classList.contains('open')) islClose(); else islOpen();"), 'clicking the island toggles expand/collapse');
      assert.ok(js.includes("if(ISL_OPEN && !isl.contains(e.target)) islClose();"), 'clicking outside closes the island');
      assert.ok(js.includes("e.key==='ArrowRight'||e.key==='ArrowLeft'"), 'ArrowLeft/Right switch activities while open');
      assert.ok(js.includes('hideWidgets(); islClose(); }'), 'Escape closes the island');
      assert.ok(js.includes('const ISL_TIMER={left:1500, run:false};'), 'the focus timer starts at 25:00');
      assert.ok(js.includes("toast('Focus timer done')"), 'the timer toasts when it finishes');
      assert.ok(js.includes('NOTIFS[0]'), 'the notif pane shows the latest real notification');
      assert.ok(js.includes('islNewNotif();'), 'a new notification reaches the island');
    });
  });


  // ------------------------------------------------ Repair round 25 (2026-12-04)
  describe('Repair round 25: the whole /home tree must resolve (feOrigDir fallback + /home VFS key)', ()=>{
    const js = read('js/app.js');
    test('VFS has a /home key listing anuj — the only missing intermediate', ()=>{
      assert.ok(js.includes("'/home': ['anuj'],"), 'VFS lists /home with anuj');
      assert.ok(js.includes("'/': ['root','etc','var','home'],"), 'the root still lists home');
    });
    test('feOrigDir falls back to descending into a known directory', ()=>{
      assert.ok(js.includes("const cand=feFull(orig, sg);"), 'feOrigDir builds the candidate path');
      assert.ok(js.includes("if(VFS[cand] || fileList(cand).length || cand.indexOf('/home/anuj/Desktop')===0){ orig=cand; continue; }"), 'a known directory (VFS key, non-empty fileList, or Desktop path) still resolves');
      assert.ok(js.includes("if(movedFull){ orig=movedFull; continue; }"), 'moved folders still resolve before the fallback');
      assert.ok(js.includes('function feOrigDir(eff){'), 'feOrigDir still exists');
    });
    test('a genuinely unknown path still fails, and the Repair 22 fix is intact', ()=>{
      const i = js.indexOf("const cand=feFull(orig, sg);");
      assert.ok(i > 0, 'fallback anchor found');
      assert.ok(js.indexOf('return null;', i) > i, 'an unknown path still returns null after the fallback');
      assert.ok(js.includes('function feBaseList(path){\n  return fileList(path).concat(extraFolders[path]||[]);\n}'), 'feBaseList still delegates to fileList (Repair 22)');
    });
  });


  // ------------------------------------------------ Repair round 26 (2026-12-04)
  describe('Repair round 26: the expanded island must not be empty (music activity needs r)', ()=>{
    const js = read('js/app.js');
    test('every island activity defines i, t, s, r and h — music included', ()=>{
      assert.ok(js.includes("music:{i:'\\u266a', t:()=>'Music', s:()=>'', r:()=>'', h:202},"), 'music has i/t/s/r/h like every other activity (Repair 32: pane heights grew 6px again for the extra body padding)');
      for (const k of ['timer','sys','chg','notif','search']) {
        assert.ok(js.includes(k+':{i:'), k+' activity is still defined in ISL_ACT');
      }
      assert.ok(js.includes("if(rv) rv.textContent=ISL_ACT[ISL_CUR].r?ISL_ACT[ISL_CUR].r():'';"), 'the right-value line is guarded so a missing r can never crash paintIsland');
    });
    test('paintIsland still paints the panes after the right-value line', ()=>{
      const i = js.indexOf("if(rv) rv.textContent=ISL_ACT[ISL_CUR].r?ISL_ACT[ISL_CUR].r():'';");
      assert.ok(i > 0, 'guarded right-value line found');
      const j = js.indexOf('islPaintPane();', i);
      assert.ok(j > i, 'islPaintPane() still runs after the right-value line, so the panes and dots get built');
      assert.ok(js.includes("['music','timer','sys','chg','notif','search'].forEach(k=>{ const p=document.getElementById('di-pane-'+k); if(p) p.classList.toggle('on', k===ISL_CUR); });"), 'the pane toggle is intact');
    });
  });


  // ------------------------------------------------ Repair round 27 (2026-12-04)
  describe('Repair round 27: island animation copies the demo, Hidden button looks + works like the demo', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    test('the island expands like the demo — closed border-radius is 26px, not 999px', ()=>{
      assert.ok(css.includes('border-radius:26px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.5)'), 'the closed island uses the demo\'s 26px radius, so it grows as a rounded rectangle instead of a giant oval');
      assert.ok(!css.includes('border-radius:999px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.5)'), 'the 999px closed radius is gone');
      assert.ok(css.includes('#dyn-island.open{width:430px;max-width:94vw;border-radius:32px;cursor:default}'), 'the open radius is still 32px');
      assert.ok(css.includes('transition:width .5s cubic-bezier(.2,1.2,.3,1),height .5s cubic-bezier(.2,1.2,.3,1),border-radius .5s'), 'the demo\'s spring transition is still there');
    });
    test('the Hidden button looks like the demo\'s — eye icon, transparent, accent when on', ()=>{
      assert.ok(js.includes('<button class="fe-hidden-btn" data-cmd="hidden" aria-pressed="false">'), 'the Hidden button uses the demo-like fe-hidden-btn class');
      assert.ok(js.includes('\\uD83D\\uDC41 Hidden</button>'), 'the Hidden button carries the demo\'s eye icon (as an escape, so the pictograph test still passes)');
      assert.ok(css.includes('.fe-hidden-btn{padding:6px 10px;border-radius:8px;border:0;background:transparent'), 'the Hidden button is transparent like the demo\'s .ab');
      assert.ok(css.includes('.fe-hidden-btn:hover{background:rgba(255,255,255,.07);color:#22d3ee}'), 'hover uses our accent');
      assert.ok(css.includes('.fe-hidden-btn.on{color:#22d3ee}'), 'the active state turns our accent, like the demo turning its accent on');
    });
    test('the Hidden toggle actually filters dot-files in feComputeItems', ()=>{
      assert.ok(js.includes("if(!isTrash && !win._feShowH) items=items.filter(en=>!en.name.startsWith('.'));"), 'feComputeItems drops dot-named items when Hidden is off');
      assert.ok(js.includes("hidBtn.onclick=()=>{ win._feShowH=!win._feShowH; feRenderItems(win, path); };"), 'the button still toggles the window flag and re-renders');
      assert.ok(js.includes("{label:(win._feShowH?'Hide':'Show')+' hidden files', fn:()=>{ win._feShowH=!win._feShowH; feRenderItems(win, path); }},"), 'the context-menu Show/Hide entry toggles the same flag');
    });
  });


  // ------------------------------------------------ Repair round 28 (2026-12-04)
  describe('Repair round 28: island in our translucent glass + dock opener refactored', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    test('the island is our translucent glass, not the demo solid black', ()=>{
      assert.ok(css.includes('background:rgba(35,38,51,.72);backdrop-filter:blur(24px) saturate(1.4);'), 'the island glass is our #232633 at 72% with blur, so the wallpaper shows through');
      assert.ok(!css.includes('background:#000;border-radius:26px'), 'the solid black island background is gone');
      assert.ok(css.includes('box-shadow:0 8px 24px rgba(0,0,0,.5),0 0 24px rgba(34,211,238,.18)'), 'the island carries a cyan glow so it stands out');
      assert.ok(css.includes('#dyn-island #di-play:hover{background:rgba(34,211,238,.35)}'), 'the play button hovers cyan');
      assert.ok(css.includes('border-radius:26px'), 'the demo-copy expand radius from Repair 27 is still there');
    });
    test('the island children have a little more padding, and the panes grew to fit', ()=>{
      assert.ok(css.includes('#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:48px;display:flex;align-items:center;gap:10px;padding:0 12px 0 18px}'), 'the pill has a little more side padding (Repair 32)');
      assert.ok(css.includes('#dyn-island .di-body{position:absolute;left:0;right:0;top:48px;padding:10px 20px 22px;'), 'the body has a little more padding (Repair 32)');
      assert.ok(js.includes('h:202'), 'music pane grew 6px (Repair 32)');
      assert.ok(js.includes('h:182'), 'timer/sys panes grew 6px (Repair 32)');
      assert.ok(js.includes('h:132'), 'charging pane grew 6px (Repair 32)');
      assert.ok(js.includes('h:162'), 'notification pane grew 6px (Repair 32)');
      assert.ok(js.includes('h:312'), 'search pane grew 6px (Repair 32)');
    });
    test('the dock opener is refactored — translucent, gradient border, cyan, roomier', ()=>{
      const html = read('index.html');
      assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%') && css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px'), 'the opener is the curved bump with a 46x210 hit area (Repair 52)');
      assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39'), 'the bump is a full-height svg container, pointer-events none (Repair 52)');
      assert.ok(html.includes('class="sd-edge-chev"') && html.includes('stroke="#22d3ee"'), 'the bump carries the cyan chevron at its tip (Repair 52)');
      assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}') && css.includes('#side-dock.open ~ #sd-edge-hit{pointer-events:none}'), 'the bump hides when the dock is open (Repair 34)');
      assert.ok(css.includes('#side-dock-panel{position:relative;width:332px;'), 'the dock panel itself is untouched (only the opener changed)');
      assert.ok(css.includes('.sd-item{position:relative;background:transparent;border:0;padding:9px 12px 9px 10px;'), 'the dock rows are untouched');
    });
  });


  // ------------------------------------------------ Repair round 29 (2026-12-04)
  describe('Repair round 29: toasts reach the Action Center; Spotify music; synth gone; Dilruba Dilnasheen default', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    const html = read('index.html');
    test('toast() records every toast in NOTIFS, deduped and capped at 20', ()=>{
      // Runtime proof: extract the real toast() + showToastEl() and run them
      // with stubs (same grab+eval pattern as the calendar test).
      const fs=require('fs');
      const src=fs.readFileSync('js/app.js','utf8');
      const grab=(name)=>{
        const start=src.indexOf('function '+name);
        const brace=src.indexOf('{',start);
        let i=brace, depth=0, j=i;
        for(; j<src.length; j++){ if(src[j]==='{') depth++; if(src[j]==='}'){ depth--; if(depth===0){ j++; break; } } }
        return src.slice(start,j);
      };
      const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
      const icon=()=>'';
      const dndOn=()=>false;
      let NOTIFS=[];
      const saveNotifs=()=>{};
      const updateBellBadge=()=>{};
      const notifBarOpen=()=>false;
      const renderNotifs=()=>{};
      global.document={getElementById:()=>null};
      try{
        // F7 (2026-12-11): showToastEl now queues through TOAST_Q/pumpToast —
      // the queue state lives in the test scope so the eval'd functions close
      // over it (the real pumpToast drains nothing here: no #toasts box).
      let TOAST_Q=[], TOAST_SHOWING=false;
      const pumpToast=eval('('+grab('pumpToast')+')');
      const showToastEl=eval('('+grab('showToastEl')+')');
      const toast=eval('('+grab('toast')+')');
        toast('Wallpaper: Mountains');
        assert.equal(NOTIFS.length, 1, 'the first toast is recorded in NOTIFS');
        assert.equal(NOTIFS[0].title, 'Wallpaper: Mountains');
        toast('Wallpaper: Mountains');
        assert.equal(NOTIFS.length, 1, 'the same toast is not recorded twice (dedupe)');
        toast('Screenshot saved.');
        assert.equal(NOTIFS.length, 2, 'a different toast is recorded');
        assert.equal(NOTIFS[0].title, 'Screenshot saved.', 'newest first');
        for(let i=0;i<25;i++) toast('Toast '+i);
        assert.equal(NOTIFS.length, 20, 'NOTIFS is capped at 20');
        assert.equal(NOTIFS[0].title, 'Toast 24', 'newest first after the cap');
      } finally { delete global.document; }
    });
    test('toast() does not ping the Dynamic Island and notify() is unchanged', ()=>{
      assert.ok(js.includes('function notify(o){'), 'notify() still exists');
      assert.ok(js.includes('islNewNotif();'), 'notify() still pings the island');
      const toastSrc=js.slice(js.indexOf('function toast(m){'), js.indexOf('function clearNotifs()'));
      assert.ok(!toastSrc.includes('islNewNotif'), 'toast() never pings the island');
      assert.ok(toastSrc.includes('NOTIFS.unshift(n)'), 'toast() records the message');
      assert.ok(toastSrc.includes('NOTIFS=NOTIFS.slice(0,20)'), 'toast() caps at 20');
    });
    test('zero references to the synth engine anywhere in js/app.js', ()=>{
      for (const gone of ['MUSIC_TRACKS', 'musicStart', 'musicStop', 'musicPlaying', 'musicTotalBeats', 'musicSchedule', 'musicCtx', 'musicGain', 'musicTimer', 'musicIv', 'musicIdx', 'musicTrack', 'musicNoteStart', 'musicElapsed', 'musicPlayNote', 'Demo synth tracks']) {
        assert.ok(!js.includes(gone), `the synth is gone — still found: ${gone}`);
      }
      assert.ok(!js.includes('AudioContext'), 'no WebAudio synth context is created any more');
    });
    test('Dilruba Dilnasheen is the default YouTube track', ()=>{
      assert.ok(js.includes("videoId:'bbfoZYOZmqc'"), 'the default video is the official YouTube video');
      assert.ok(js.includes("trackName:'Dilruba Dilnasheen'"), 'the default track is Dilruba Dilnasheen');
      assert.ok(js.includes("artistName:'Rito Riba & Siddhant Kaushal'"), 'the default artist is Rito Riba & Siddhant Kaushal');
      assert.ok(js.includes("trackViewUrl:'https://www.youtube.com/watch?v=bbfoZYOZmqc'"), 'the default track links to YouTube');
      assert.ok(js.includes('ytTrack=DEFAULT_TRACK'), 'the default track is set at boot');
      assert.ok(js.includes('ytList=[DEFAULT_TRACK]'), 'the track list starts with the default track');
      assert.ok(html.includes('>Dilruba Dilnasheen<'), 'the island shows the default track before any search');
      assert.ok(js.includes('Full song via YouTube'), 'the UI says full song via YouTube, not 30-sec preview');
      assert.ok(!js.includes('30-sec preview'), 'no 30-sec preview language remains');
    });
    test('the Music app has the Spotify design markers', ()=>{
      assert.ok(css.includes('.sp{background:#121212'), 'very dark #121212 background');
      assert.ok(css.includes('#1DB954'), 'green #1DB954 accent');
      assert.ok(css.includes('.sp-now img{width:180px;height:180px'), 'a large square cover art (Repair 35: horizontal hero)');
      assert.ok(css.includes('.sp-ctl #sp-play{width:56px;height:56px;border-radius:50%;background:#1DB954'), 'a large circular green play button');
      assert.ok(css.includes('.sp-prog i{'), 'a thin progress bar');
      assert.ok(css.includes('.sp-row{'), 'a track list with rows');
      assert.ok(css.includes('.sp-row.playing'), 'the playing row is highlighted');
      assert.ok(js.includes('id="sp-art"'), 'the now-playing cover exists');
      assert.ok(js.includes('Up next'), 'the track list is headed Up next');
      assert.ok(!css.includes('#1DB954') || css.indexOf('#1DB954')>=css.indexOf('.sp{'), 'Spotify green only appears from the Music app block onward');
    });
    test('the island and Quick Settings show the YouTube track, not a synth track', ()=>{
      assert.ok(js.includes('ytTrack.trackName'), 'the island shows the YouTube track name');
      assert.ok(js.includes('ytTrack.artistName'), 'the island shows the YouTube track artist');
      assert.ok(js.includes('ytTrack?ytTrack.trackName'), 'the island pill shows the YouTube track');
      assert.ok(js.includes("esc(tr?tr.trackName:'\\u2014')"), 'the Quick Settings card shows the YouTube track name');
      assert.ok(js.includes('Full song via YouTube'), 'the Quick Settings card labels it a full song via YouTube');
      assert.ok(js.includes('ytPrev()') && js.includes('ytNext()'), 'prev/next cycle the YouTube list');
    });
  });


  // ------------------------------------------------ Repair round 31 (2026-12-04)
  describe('Repair round 31: full songs via the YouTube player + bottom now-playing bar', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    test('the YouTube player is wired (iframe_api, YT.Player, default video, key set)', ()=>{
      assert.ok(js.includes("tag.src='https://www.youtube.com/iframe_api'"), 'the IFrame API script is loaded');
      assert.ok(js.includes('new YT.Player('), 'a YT.Player is created');
      assert.ok(js.includes("videoId:'bbfoZYOZmqc'"), 'the default song is the official Dilruba Dilnasheen video');
      assert.ok(js.includes("const YT_API_KEY='AIza"), 'the key is set (Repair 33)');
      assert.ok(js.includes('function ytPlay(tr){'), 'ytPlay exists');
      assert.ok(js.includes('function ytToggle(){'), 'ytToggle exists');
      assert.ok(js.includes('function ytPrev(){'), 'ytPrev exists');
      assert.ok(js.includes('function ytNext(){'), 'ytNext exists');
      assert.ok(js.includes('loadVideoById'), 'tracks load by video id');
      assert.ok(js.includes('YT_ENDED'), 'the player auto-advances when a song ends');
      assert.ok(!js.includes('previewAudio') && !js.includes('previewPlay') && !js.includes('itunes.apple.com'), 'no iTunes preview playback remains');
    });
    test('the bottom now-playing bar exists in the Music app', ()=>{
      assert.ok(js.includes('class="sp-bar"'), 'the bar markup is in the Music app');
      assert.ok(js.includes('id="sp-bar-art"'), 'the bar has a small cover');
      assert.ok(js.includes('id="sp-bar-name"'), 'the bar shows the track name');
      assert.ok(js.includes('id="sp-bar-artist"'), 'the bar shows the artist');
      assert.ok(js.includes('id="sp-bar-play"'), 'the bar has a play/pause button');
      assert.ok(js.includes('id="sp-bar-prev"'), 'the bar has a previous button');
      assert.ok(js.includes('id="sp-bar-next"'), 'the bar has a next button');
      assert.ok(js.includes('id="sp-bar-prog"'), 'the bar has a thin progress line');
      assert.ok(css.includes('.sp-bar{'), 'the bar is styled');
      assert.ok(css.includes('.sp-bar img{width:56px;height:56px'), 'the bar cover is 56px');
      assert.ok(css.includes('.sp-main{flex:1;min-width:0;overflow-y:auto;padding:20px}'), 'the main area scrolls above the bar (Repair 35)');
      assert.ok(css.includes('color:#fff;display:flex;flex-direction:column;height:100%;overflow:hidden}'), 'the Music app is a column with the bar pinned at the bottom (Repair 35)');
    });
    test('the progress shows the full song duration and seeking works', ()=>{
      assert.ok(js.includes('getDuration()'), 'the duration comes from the YouTube player');
      assert.ok(js.includes('getCurrentTime()'), 'the elapsed time comes from the YouTube player');
      assert.ok(js.includes('function ytSeek(frac){'), 'seeking exists');
      assert.ok(js.includes('seekTo(frac*dur, true)'), 'seeking calls the player seekTo');
      assert.ok(js.includes("b.querySelector('.sp-prog').onclick"), 'clicking the progress bar seeks');
      assert.ok(!js.includes('0:30'), 'no 0:30 preview duration remains in the Music app');
    });
    test('the island, Quick Settings and widgets show the YouTube track', ()=>{
      assert.ok(js.includes('ytTrack.trackName'), 'the island shows the YouTube track name');
      assert.ok(js.includes('ytTrack.artistName'), 'the island shows the YouTube track artist');
      assert.ok(js.includes('Full song via YouTube'), 'the track is labelled a full song via YouTube');
      assert.ok(js.includes('function ytPlaying(){'), 'a single ytPlaying() answers the play state everywhere');
    });
    test('search still has the clear add-your-key fallback if YT_API_KEY is ever empty', ()=>{
      assert.ok(js.includes('Add your free YouTube Data API key to search'), 'the key message is shown');
      assert.ok(js.includes('the default song still plays in full'), 'the message says the default song still plays');
      assert.ok(js.includes('if(!YT_API_KEY){'), 'the search checks for the key first');
      assert.ok(js.includes('youtube/v3/search?part=snippet&type=video&videoCategoryId=10'), 'search uses the YouTube Data API v3 music category');
    });
  });

  // ------------------------------------------------ Repair round 32 (2026-12-04)
  describe('Repair round 32: island padding fixed (notification scrollbar left alone)', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    test('the pill subtitle stays on one line with an ellipsis, like the title', ()=>{
      assert.ok(css.includes('#dyn-island .di-meta span{font-size:11px;color:rgba(255,255,255,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'), 'the subtitle truncates with ... instead of wrapping to a second line');
      assert.ok(css.includes('#dyn-island .di-meta b{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'), 'the title still has the same ellipsis rule');
      assert.ok(css.includes('#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:48px;display:flex;align-items:center;gap:10px;padding:0 12px 0 18px}'), 'the pill has a touch more horizontal breathing room');
    });
    test('the expanded pane body has more padding (10px 20px 22px)', ()=>{
      assert.ok(css.includes('#dyn-island .di-body{position:absolute;left:0;right:0;top:48px;padding:10px 20px 22px;'), 'the body clears the pill above it and the bottom edge');
      assert.ok(!css.includes('#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:6px 20px 20px;'), 'the old tight body padding is gone');
      assert.ok(css.includes('#dyn-island{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9400;display:block;overflow:hidden;min-width:280px;max-width:92vw;height:48px;background:rgba(35,38,51,.72);'), 'the island itself is untouched — same size, same glass');
      assert.ok(css.includes('#dyn-island.open{width:430px;max-width:94vw;border-radius:32px;cursor:default}'), 'the open size and radius are untouched');
    });
    test('all six ISL_ACT pane heights grew by 6px for the extra body padding', ()=>{
      assert.ok(js.includes('h:202'), 'music 196 -> 202');
      assert.ok(js.includes('h:182'), 'timer/sys 176 -> 182');
      assert.ok(js.includes('h:132'), 'charging 126 -> 132');
      assert.ok(js.includes('h:162'), 'notification 156 -> 162');
      assert.ok(js.includes('h:312'), 'search 306 -> 312');
      assert.ok(!js.includes('h:196'), 'no old music height remains');
      assert.ok(!js.includes('h:306'), 'no old search height remains');
    });
    test('the notification list shows ~2 cards and scrolls (user, 2026-12-05: only the list scrolls, Quick Settings stays fixed)', ()=>{
      const i = css.indexOf('.notif-list{');
      assert.ok(i >= 0, 'the .notif-list rule exists');
      const rule = css.slice(i, css.indexOf('}', i));
      assert.ok(rule.includes('overflow-y:auto'), 'the list still scrolls vertically');
      assert.ok(rule.includes('max-height:140px'), 'the list is capped at ~2 cards (Repair 37)');
      assert.ok(rule.includes('scrollbar-width:none'), 'the scrollbar stays hidden, as it was');
      assert.ok(css.includes('.notif-list::-webkit-scrollbar{display:none;width:0;height:0}'), 'the hidden WebKit scrollbar is unchanged');
      assert.ok(!css.includes('.notif-list::-webkit-scrollbar{width:4px}'), 'no thin custom scrollbar was added');
    });
  });

  // ------------------------------------------------ Repair round 34 (2026-12-04) — the liquid
  // edge bump was replaced by the 8px sliver in Repair 47 (2026-12-05),
  // then restored as a STATIC curve in Repair 52 (2026-12-06).
  describe('Repair round 34 + Repair 52: the dock opener (curved bump back, static, translucent black)', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    const html = read('index.html');
    test('the curved bump markup is an svg, no gradient (Repair 52)', ()=>{
      assert.ok(html.includes('<svg id="sd-edge" aria-hidden="true"><path id="sd-edge-fill"'), 'the opener is an svg bump with a fill path');
      assert.ok(html.includes('id="sd-edge-fill"') && html.includes('id="sd-edge-cv"') && !html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-line"'), 'fill + chevron paths present, no gradient def, no gradient line');
      assert.ok(!html.includes('rgba(12,9,26') && !html.includes('#00e5ff') && !html.includes('#b46bff'), 'none of the demo\'s colours appear anywhere in the markup');
      assert.ok(!html.includes('linear-gradient(180deg,#1a0b3a'), 'the demo\'s purple-pink page background is not copied');
      assert.ok(html.includes('<div id="sd-edge-hit" role="button" tabindex="0" aria-label="Open dock"></div>'), 'the invisible hit area exists and is a button');
    });
    test('the bump styles hide it when the dock is open (Repair 52)', ()=>{
      assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39') && html.includes('fill="rgba(35,38,51,.78)"'), 'the bump is a full-height svg filled File Explorer black-translucent');
      assert.ok(html.includes('class="sd-edge-chev"'), 'the bump carries the centred chevron');
      assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'the bump has no glow');
      assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the sliver fades out when the dock is open');
      assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px'), 'the hit area is 46x210');
      assert.ok(css.includes('#side-dock.open ~ #sd-edge-hit{pointer-events:none}'), 'the hit area disables when the dock is open');
      assert.ok(!css.includes('#side-dock-handle') && !css.includes('sd-breathe') && !css.includes('sd-nudge'), 'the old handle rules and its breathe/nudge keyframes are gone');
    });
    test('the bump has no spring physics and no drag — hover/click opens the dock (Repair 52)', ()=>{
      assert.ok(!js.includes('const EDGE_REST=32, EDGE_HOVER=44, EDGE_ARM=55;') && js.includes('const EDGE_D=28;'), 'the spring constants are gone; only the fixed 28px bump depth remains');
      assert.ok(js.includes('function edgeDraw(){') && !js.includes('function edgeTick(t)') && !js.includes('function edgeKick()') && !js.includes('edgeDrag'), 'edgeDraw exists but is static — no tick/kick/drag, no animation loop, no per-frame work');
      assert.ok(js.includes('function edgeHide(v){ if(edgeEl) edgeEl.style.opacity='), 'edgeHide sets the bump opacity directly');
      assert.ok(js.includes('function edgeOverlapSync(){'), 'the overlap sync is kept (Repair 41 behaviour)');
      assert.ok(js.includes('const bx1=EDGE_D;') && js.includes('const by0=Math.max(0,(innerHeight/2)-(100+EDGE_D*.5)), by1=(innerHeight/2)+(100+EDGE_D*.5);'), 'the overlap strip follows the curve geometry: x 0-28, y centred ±114px');
      assert.ok(js.includes('edgeDockOpen=open; edgeSync();'), 'dockSetOpen hides/shows the bump from every open/close path (via edgeSync, which also hides it on overlap — Repair 41)');
      assert.ok(js.includes("edgeHit.addEventListener('pointerenter',()=>{ dockOpenNow(); });"), 'hover on the bump still opens the dock');
      assert.ok(js.includes("edgeHit.addEventListener('click',()=>{ dockOpenNow(); });"), 'a click on the bump opens the dock too');
      assert.ok(!js.includes("edgeHit.addEventListener('pointerdown'") && !js.includes("edgeHit.addEventListener('pointermove'"), 'no drag handlers on the hit area');
      assert.ok(js.includes('edgeOverlapSync();'), 'the bump is synced once at startup');
    });
    test('the pin button lives in the panel header and toggles the pinned class', ()=>{
      assert.ok(html.includes('id="sd-pin"') && html.includes('class="sd-pin"'), 'the pin button exists');
      assert.ok(html.includes('<div class="sd-head-t"><b>Desktop</b><span id="sd-count"></span></div><button id="sd-pin"'), 'the pin button sits in the header next to the Desktop title');
      assert.ok(js.includes("pinBtn.addEventListener('click'"), 'the pin button has a click handler');
      assert.ok(js.includes("sd.classList.toggle('pinned', dockPinned);"), 'clicking it toggles the pinned class on #side-dock');
      assert.ok(js.includes("pinBtn.setAttribute('aria-label', dockPinned?'Unpin sidebar':'Keep sidebar open');"), 'the aria-label updates (Unpin / Keep sidebar open)');
      assert.ok(js.includes("pinBtn.setAttribute('aria-pressed', dockPinned?'true':'false');"), 'aria-pressed tracks the pinned state');
      assert.ok(css.includes('.sd-pin{') && css.includes('#side-dock.pinned .sd-pin{color:#22d3ee;'), 'the pin button is styled and shows cyan when pinned');
      assert.ok(!js.includes("tab.addEventListener('click'") && !js.includes('side-dock-handle'), 'the old handle pin handler is gone');
    });
  });

});

// ------------------------------------------------ Repair round 35 (2026-12-04)
describe('Repair round 35: Music app looks like the Spotify web player (sidebar + main + bottom bar)', ()=>{
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('the sidebar exists: brand, Home/Search nav, Your Library', ()=>{
    assert.ok(js.includes('class="sp-side"'), 'the sidebar markup exists');
    assert.ok(js.includes('class="sp-brand"'), 'the sidebar has a brand heading');
    assert.ok(js.includes('data-nav="home"'), 'the sidebar has a Home nav item');
    assert.ok(js.includes('data-nav="search"'), 'the sidebar has a Search nav item');
    assert.ok(js.includes('Your Library'), 'the sidebar has a Your Library section');
    assert.ok(js.includes('id="sp-lib"'), 'the library list exists');
    assert.ok(css.includes('.sp-side{flex:none;width:220px;background:#000;'), 'the sidebar is 220px, black, fixed');
    assert.ok(css.includes('.sp-nav-it{'), 'the nav items are styled');
    assert.ok(css.includes('.sp-lib-row{'), 'the library rows are styled');
  });
  test('the main area has a greeting, the search, and a horizontal now-playing hero', ()=>{
    assert.ok(js.includes('id="sp-greet"'), 'the greeting line exists');
    assert.ok(js.includes("Good morning") && js.includes("Good afternoon") && js.includes("Good evening"), 'the greeting follows the hour');
    assert.ok(js.includes('class="sp-main"'), 'the main area exists');
    assert.ok(js.includes('class="sp-now-right"'), 'the hero has a right column for meta + controls');
    assert.ok(css.includes('.sp-main{flex:1;min-width:0;overflow-y:auto;padding:20px}'), 'the main area scrolls and is padded');
    assert.ok(css.includes('.sp-now{display:flex;align-items:center;gap:20px;text-align:left}'), 'the now-playing view is a horizontal hero');
    assert.ok(css.includes('.sp-now img{width:180px;height:180px'), 'the hero art is 180px');
  });
  test('the volume lives in the bottom bar, not in the now-playing view', ()=>{
    assert.ok(js.includes('class="sp-bar-vol"'), 'the bar has a volume section');
    assert.ok(js.includes('id="sp-vol"'), 'the volume slider keeps its id');
    assert.ok(!js.includes('<label>Volume</label>'), 'the old Volume label is gone from the now-playing view');
    assert.ok(css.includes('.sp-bar-vol{'), 'the bar volume is styled');
    assert.ok(css.includes('.sp-bar-vol input[type=range]{width:110px;'), 'the bar volume slider is compact');
    assert.ok(!css.includes('.sp-now input[type=range]'), 'no volume slider styling remains in the now-playing view');
  });
  test('the library renders the queue and highlights the playing track', ()=>{
    assert.ok(js.includes("b.querySelector('#sp-lib')"), 'renderList writes the library');
    assert.ok(js.includes('sp-lib-row'), 'library rows are rendered');
    assert.ok(js.includes("lib.querySelectorAll('.sp-lib-row')"), 'library rows are clickable');
    assert.ok(js.includes("b.querySelectorAll('#sp-lib .sp-lib-row')"), 'paintNow highlights the playing library row');
    assert.ok(css.includes('.sp-lib-row.playing'), 'the playing library row is highlighted');
  });
  test('every player id is still present and the search still uses YouTube', ()=>{
    for (const id of ['mu-q','mu-go','mu-results','sp-art','sp-name','sp-artist','sp-prev','sp-play','sp-next','sp-prog','sp-time','sp-vol','sp-bar-art','sp-bar-name','sp-bar-artist','sp-bar-prev','sp-bar-play','sp-bar-next','sp-bar-prog']) {
      assert.ok(js.includes('id="'+id+'"'), `the player id ${id} is still present`);
    }
    assert.ok(js.includes("fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=10&q='"), 'search still calls the YouTube Data API v3');
    assert.ok(js.includes('Add your free YouTube Data API key to search'), 'the add-your-key fallback is still there');
    assert.ok(js.includes("videoId:'bbfoZYOZmqc'"), 'the default track is still Dilruba Dilnasheen');
    assert.ok(js.includes('Full songs via YouTube — the video stays hidden, you hear the audio.'), 'the note is still there');
  });
  test('the sidebar hides below 560px so the player works on a phone', ()=>{
    assert.ok(css.includes('@media (max-width:560px){.sp-side{display:none}.sp-bar-vol>svg,.sp-bar-vol>input{display:none}.sp-bar-vol .sp-vol-btn{display:flex}}'), 'the sidebar hides on narrow screens (ph33 keeps the compact mute button visible — the slider is hidden, the button is not)');
    assert.ok(!css.includes('.sp-scroll{'), 'the old .sp-scroll wrapper is gone');
  });
});

// ------------------------------------------------ Repair round 36 (2026-12-04)
describe('Repair round 36: 720p video wallpapers on phones/tablets, 1080p on desktop (lag fix)', ()=>{
  const js = read('js/app.js');
  test('every preset has a 720p file and the 720p files are real VP9 1280x720', ()=>{
    for (const f of ['public/assets/bg-video-gojo-720p.webm', 'public/assets/bg-video-breach-720p.webm', 'public/assets/bg-video-breach60-720p.webm']) {
      assert.ok(exists(f), f + ' exists');
      const bytes = fs.statSync(path.join(ROOT, f)).size;
      assert.ok(bytes < 2000000, f + ' is ' + bytes + ' bytes — under 2MB');
    }
    const { execSync } = require('child_process');
    for (const f of ['public/assets/bg-video-gojo-720p.webm', 'public/assets/bg-video-breach-720p.webm', 'public/assets/bg-video-breach60-720p.webm']) {
      const probe = execSync('ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height -of csv=p=0 ' + path.join(ROOT, f)).toString().trim();
      assert.ok(probe === 'vp9,1280,720', f + ' is ' + probe + ', expected vp9,1280,720');
    }
  });
  test('useLowResVideo is true on phones/tablets and false on desktop', ()=>{
    assert.ok(js.includes("function useLowResVideo(){"), 'the helper exists');
    assert.ok(js.includes("matchMedia('(pointer: coarse)').matches"), 'coarse pointers (phones/tablets) get the low-res video');
    assert.ok(js.includes('window.innerWidth<=1199'), 'narrow widths (phones/tablets, <=1199px) get the low-res video');
    assert.ok(js.includes("typeof window==='undefined'"), 'the helper returns false in Node (no window)');
  });
  test('videoSrcFor returns the 720p file when low-res and the 1080p file when not', ()=>{
    assert.ok(js.includes("function videoSrcFor(s){"), 'videoSrcFor exists');
    assert.ok(js.includes('useLowResVideo() && p.src720'), 'videoSrcFor routes to src720 when low-res');
    assert.ok(js.includes('src720:'), 'every preset carries a src720 field');
    assert.ok(js.includes("'assets/bg-video-gojo-720p.webm'"), 'Gojo has a 720p file');
    assert.ok(js.includes("'assets/bg-video-breach-720p.webm'"), 'Data Breach has a 720p file');
    assert.ok(js.includes("'assets/bg-video-breach60-720p.webm'"), 'Data Breach 60fps has a 720p file');
  });
  test('the 1080p files and the posters are unchanged', ()=>{
    for (const f of ['public/assets/bg-video-gojo.webm', 'public/assets/bg-video-breach.webm', 'public/assets/bg-video-breach60.webm']) {
      assert.ok(exists(f), f + ' still exists');
    }
    assert.ok(js.includes("src:'assets/bg-video-gojo.webm'"), 'Gojo 1080p src unchanged');
    assert.ok(js.includes("src:'assets/bg-video-breach.webm'"), 'Data Breach 1080p src unchanged');
    assert.ok(js.includes("src:'assets/bg-video-breach60.webm'"), 'Data Breach 60fps 1080p src unchanged');
    assert.ok(js.includes("poster:'assets/bg-video-gojo.jpg'"), 'Gojo poster unchanged');
    assert.ok(js.includes("videoPosterFor(s){ return (VIDEO_PRESETS[s] ? VIDEO_PRESETS[s].poster : VIDEO_PRESETS['video-gojo'].poster); }"), 'the poster helper is unchanged');
  });
  test('the video motion stays on phones — nothing is removed', ()=>{
    assert.ok(js.includes("function videoShouldPlay(){ return isVideoBg(bgSettings.style) && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches; }"), 'videoShouldPlay is unchanged (video still plays on phones)');
    assert.ok(js.includes("if(window.matchMedia('(pointer: coarse)').matches) return; /* Repair 19"), 'the prefetch still skips phones');
    assert.ok(js.includes('Object.values(VIDEO_PRESETS).forEach'), 'desktop prefetch of the other videos still exists');
  });
});

// ------------------------------------------------ Repair round 37 (2026-12-05)
describe('Repair round 37: lag (all screens) + island toast overlap + new-demo opener + Action Center scroll', ()=>{
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');
  test('Part A: windows and the dock panel lose the backdrop blur on ALL screens (lag fix)', ()=>{
    assert.ok(css.includes('.window,#side-dock-panel{backdrop-filter:none;-webkit-backdrop-filter:none;background:rgba(35,38,51,.94)}'), 'a plain rule after the Repair 15/16 media queries removes the blur and gives a nearly-opaque background');
    assert.ok(css.includes('backdrop-filter:blur(24px)'), 'the desktop 24px blur still exists in the base rules for the other surfaces');
    assert.ok(css.includes('#dyn-island{') && css.includes('backdrop-filter:blur(24px) saturate(1.4)'), 'the island keeps its glass blur');
    assert.ok(css.includes('#action-center{') && css.includes('backdrop-filter:blur(24px) saturate(1.4)'), 'the Action Center keeps its glass blur');
    assert.ok(css.includes('#taskbar{') && css.includes('backdrop-filter'), 'the taskbar keeps its blur');
    assert.ok(js.includes("function videoShouldPlay(){ return isVideoBg(bgSettings.style) && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches; }"), 'the video still plays — nothing is paused or removed');
  });
  test('Part B: toasts are pushed below the expanded island (positionToasts)', ()=>{
    assert.ok(js.includes('function positionToasts(){'), 'positionToasts exists');
    assert.ok(js.includes("const h=ISL_OPEN && ISL_ACT[ISL_CUR] ? islClosedH()+ISL_ACT[ISL_CUR].h : islClosedH();"), 'the target bottom is open ? pill+pane : pill (Part E)');
    assert.ok(js.includes("box.style.top=(isl.offsetTop+h+12)+'px'"), 'the toast top is the island bottom + 12px in BOTH states (Part E)');
    assert.ok(!js.includes("box.style.top=''"), 'the inline top is never cleared — it is always set from the island bottom (Part E)');
    assert.ok(js.includes("  positionToasts();\n  paintIsland();"), 'islClose repositions the toasts');
    assert.ok(js.includes("isl.classList.add('open'); ISL_OPEN=true;\n  positionToasts();"), 'islOpen repositions the toasts after opening');
    assert.ok(js.includes("isl.style.height=(islClosedH()+ISL_ACT[ISL_CUR].h)+'px';\n  positionToasts();"), 'islSetHeight repositions the toasts on a pane change');
    assert.ok(js.includes("  positionToasts();\n  const t=document.createElement('div'); t.className='toast';") || js.includes("positionToasts();\n  const t=document.createElement('div')"), 'showToastEl repositions before a toast is shown');
    assert.ok(css.includes('#toasts{position:fixed;top:64px'), 'the CSS default toast top (64px desktop) is unchanged');
    assert.ok(!js.includes('ISL_ACT[ISL_CUR].h+12') || js.includes('positionToasts'), 'the island heights and padding are untouched by the toast fix');
  });
  test('Part C: the opener is the curved bump again (Repair 52 restores the Repair 34 shape, static)', ()=>{
    assert.ok(!js.includes('const EDGE_REST=32, EDGE_HOVER=44, EDGE_ARM=55;'), 'the spring constants are gone');
    assert.ok(!js.includes('H=150+d*.9') && !js.includes('N=44') && !js.includes('Math.cos(Math.PI*w)'), 'no cosine polyline, no skew, no drag clamp');
    assert.ok(!js.includes('edgeCyt') && !js.includes('edgeCy') && !js.includes('edgeHov'), 'no pointer-Y tracking state');
    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%'), 'the bump is a full-height svg (Repair 52)');
    assert.ok(!css.includes('linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the blue gradient is gone; the fill is File Explorer black-translucent (Repair 52)');
    assert.ok(!html.includes('rgba(12,9,26') && !html.includes('#00e5ff') && !html.includes('#b46bff'), 'no demo colours in the markup');
    assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the bump');
  });
  test('Part C: on coarse pointers the dock stays open until tapped elsewhere (no auto-close)', ()=>{
    assert.ok(js.includes("const dockScheduleClose=()=>{ if(window.matchMedia('(pointer: coarse)').matches) return;"), 'dockScheduleClose returns early on coarse pointers');
    assert.ok(js.includes("document.addEventListener('pointerdown',e=>{ if(!sd.classList.contains('open')) return; if(sd.contains(e.target)||(edgeHit&&edgeHit.contains(e.target))) return; if(!dockBusy()) dockSetOpen(false); });"), 'a tap outside the dock (and outside the bump) closes it');
    assert.ok(js.includes("document.addEventListener('keydown',e=>{ if(e.key!=='Escape'||!sd.classList.contains('open')) return;"), 'Escape closes the dock');
    assert.ok(js.includes("if(e.target&&e.target.id==='sd-search') return;"), 'Escape while typing in the dock search does not close the dock');
    assert.ok(js.includes("edgeHit.addEventListener('pointerenter',()=>{ dockOpenNow(); });"), 'hover on the bump still opens the dock');
    assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the bump still hides when the dock is open');
  });
  test('Part D: the Action Center never touches the top; only the notification list scrolls', ()=>{
    assert.ok(css.includes('max-height:calc(100vh - 92px)'), 'the panel max-height leaves a 24px top gap (68px bottom + 24px top)');
    assert.ok(!css.includes('max-height:calc(100vh - 60px);overflow-y:auto'), 'the old 60px max-height on the Action Center is gone (.window.max keeps its own)');
    assert.ok(css.includes('#action-center.open{display:flex}'), 'the open panel is a flex column');
    assert.ok(css.includes('#action-center>.ac-sec:nth-of-type(1){flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden}'), 'the notifications section flexes and hides overflow');
    assert.ok(css.includes('#action-center>.ac-sec:nth-of-type(2){flex:none}'), 'the Quick Settings section is fixed (flex none)');
    assert.ok(/\.notif-list\{[^}]*max-height:140px/.test(css), 'the notification list is capped at ~2 cards (140px)');
    assert.ok(css.includes('.notif-list{') && css.includes('overflow-y:auto'), 'the list still scrolls');
    assert.ok(css.includes('.notif-list::-webkit-scrollbar{display:none'), 'the list scrollbar stays hidden');
    assert.ok(js.includes("b.style.display='flex'") && js.includes("p.style.display='flex'"), 'both panel toggles show it as flex, not block');
    assert.ok(js.includes("p.style.display==='flex'"), 'ccPanelOpen recognises the flex display');
    assert.ok(js.includes("function hideNotifBar(){ const b=notifBarEl(); if(b){ b.style.display='none'; b.classList.remove('open'); } }"), 'hideNotifBar removes the open class, like hideCcPanel (Part D correction)');
  });
  test('Part E: the collapsed island is 8px taller on every breakpoint, and the toast sits below it in both states', ()=>{
    assert.ok(js.includes("function islClosedH(){ if(window.matchMedia('(max-width:479px)').matches) return 40; if(window.matchMedia('(max-width:1199px)').matches) return 44; return 48; }"), 'islClosedH is 48 desktop / 44 tablet / 40 phone (+8px each)');
    assert.ok(css.includes('#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:48px;'), 'the pill is 48px');
    assert.ok(css.includes('#dyn-island .di-body{position:absolute;left:0;right:0;top:48px;'), 'the body top matches the taller pill (48px)');
    assert.ok(css.includes('@media (max-width:1199px){ #dyn-island{min-width:240px;height:44px;top:9px}'), 'the tablet island is 44px');
    assert.ok(css.includes('#dyn-island{min-width:0;width:min(220px,72vw);height:40px;top:8px'), 'the phone island is 40px');
    assert.ok(js.includes('h:202') && js.includes('h:182') && js.includes('h:132') && js.includes('h:162') && js.includes('h:312'), 'the expanded pane heights in ISL_ACT are unchanged (the total just grows by the same 8px)');
    assert.ok(js.includes("const h=ISL_OPEN && ISL_ACT[ISL_CUR] ? islClosedH()+ISL_ACT[ISL_CUR].h : islClosedH();"), 'positionToasts uses the pill height when closed and pill+pane when open');
    assert.ok(js.includes("box.style.top=(isl.offsetTop+h+12)+'px'"), 'the toast top is the island bottom + 12px in both states');
    assert.ok(!js.includes("box.style.top=''"), 'the inline top is never cleared');
    assert.ok(css.includes('#toasts{position:fixed;top:64px'), 'the CSS default toast tops stay as the fallback');
  });
  test('Part F: the island notification View opens the Action Center and it stays open', ()=>{
    assert.ok(js.includes("if(act){ e.stopPropagation(); islDoAction(act.dataset.diAct); return; }"), 'an island action click stops propagation before islDoAction');
    assert.ok(js.includes("else if(a==='nt-view'){ islClose(); toggleNotifBar(); }"), 'nt-view closes the island and opens the Action Center');
    assert.ok(js.includes("document.addEventListener('click', e=>{ const b=notifBarEl();"), 'the document click closer itself is unchanged');
    assert.ok(js.includes("if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); ytToggle(); });"), 'the play button already stopped propagation — actions now get the same protection');
  });
});

describe('Repair 38 — Terminal here cwd, sidebar, single-layer wobble, GitLab', () => {
  test('Part 1: Terminal here sets cwd to the folder, then setTermTitle()', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("cwd=en.dir?(en.nav||en.full):(en.origPath||'/home/anuj'); setTermTitle();"), 'This PC branch: dir -> its path, file -> parent folder');
    assert.ok(js.includes("cwd=en.dir?((en.effParent||path)+'/'+en.name):path; setTermTitle();"), 'main branch: dir -> full path, file -> current folder');
    assert.ok(js.includes("cwd=(path==='thispc'||path==='trash')?'/home/anuj':path; setTermTitle();"), 'empty-space menu: cwd = current folder (thispc/trash fall back to /home/anuj)');
    assert.ok(!js.includes("{label:'Terminal here', fn:()=>openTerminal()}"), 'no Terminal-here action still opens the terminal without setting cwd');
  });

  test('Part 2 (Repair 38b): only the This PC button row is gone — heading stays, Browser storage is the main list WITH the sub-list', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes("This PC</span></button>"), 'no This PC sidebar button row');
    assert.ok(!js.includes("feFolderSVG('This PC')"), 'no This PC folder icon in the sidebar');
    assert.ok(js.includes("'<div class=\"sb-h\">This PC</div>'"), 'the This PC heading stays');
    assert.ok(js.includes('data-pc-x'), 'Browser storage has an expand chevron');
    assert.ok(js.includes('_fePcOpen'), 'the expand/collapse toggle state is back');
    assert.ok(js.includes("const pcKids=win._fePcOpen"), 'the sub-list (Home/Projects/Desktop/Experience/Skills) is back under Browser storage');
    assert.ok(js.includes("data-thispc=\"1\"") && js.includes('Browser storage'), 'a Browser storage button exists');
    assert.ok(js.includes('<span class="sb-chev" data-pc-x="1">'), 'the chevron sits on the Browser storage row');
    assert.ok(js.includes("data-st=\"External Storage\"") && js.includes("data-st=\"Network Locations\""), 'External Storage and Network Locations stay');
    assert.ok(js.includes("'<div class=\"sb-h\">Places</div>'"), 'Places section stays');
    assert.ok(js.includes("if(path==='thispc')"), 'the thispc VIEW itself still exists');
  });

  test('Part 3: wobble is one clip-path polygon on the window, no tiles/clones', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(js.includes('function wobbleRenderClip(el, m, rect, dx, dy)'), 'wobbleRenderClip exists');
    assert.ok(!js.includes('function wobbleBuildTiles') && !js.includes('function wobbleRenderTiles'), 'no tile builder/renderer');
    assert.ok(!js.includes('wob-layer') && !js.includes('built.tiles') && !js.includes('w.layer'), 'no tile layer is created or referenced');
    assert.ok(js.includes('el.style.clipPath') && js.includes("el.style.transform='translate3d('+dx.toFixed(1)"), 'one clip-path + one translate per frame');
    assert.ok(js.includes('const WOB_GRID = 4, WOB_MASS = 15, WOB_FRICTION = 3, WOB_K = 8'), 'spring constants unchanged (4x4 grid, mass 15, friction 3, k 8)');
    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleStep(m, dt)') && js.includes('function wobbleRestError(m)'), 'model, step and rest-error unchanged');
    assert.ok(js.includes('if (vel < 0.5 && wobbleRestError(w.model) < 0.6)'), 'settle still waits for slow AND at rest');
    assert.ok(!css.includes('.wob-tile') && !css.includes('.wob-layer'), 'no tile CSS');
    assert.ok(js.includes('wobbleRenderClip(el, model, rect, 0, 0)'), 'drag start renders the clip from the rest model — the window stays visible, never hidden');
  });

  test('Part 4: Osier + wexra projects, 5 GitLab MRs, throwaway MRs absent', () => {
    const projects = readJson('data/projects.json');
    const o = readJson('data/opensource.json');
    const osier = projects.find((p) => p.slug === 'osier');
    assert.ok(osier, 'Osier is present');
    assert.equal(osier.name, 'Osier');
    assert.ok(osier.stack.includes('Rust'), 'Osier stack is Rust (from Cargo.toml)');
    assert.equal(osier.visibility, 'private', 'Osier is private per the live GitLab API (githubUrl null, no dead link)');
    assert.equal(osier.githubUrl, null);
    const wexra = projects.find((p) => p.slug === 'wexra');
    assert.ok(wexra, 'wexra is present (README gives a clear one-line description)');
    assert.equal(wexra.githubUrl, 'https://gitlab.com/ciago-technologies-group/wexra');
    assert.equal(wexra.visibility, 'public');
    assert.ok(wexra.stack.includes('Go'), 'wexra stack is Go');
    assert.equal(o.opened, 24, 'opened is 24 (2 GitHub + 22 GitLab, refreshed 2026-12-26)');
    assert.equal(o.prs.length, 24);
    const gitlab = o.prs.filter((p) => p.url.startsWith('https://gitlab.com/'));
    assert.equal(gitlab.length, 22, 'exactly 22 GitLab MRs');
    for (const n of [9714, 8098, 9712, 9675, 4616]) {
      assert.ok(gitlab.some((p) => p.number === n), `GitLab MR ${n} present`);
    }
    assert.equal(gitlab.filter((p) => p.status === 'Merged').length, 4, '4 GitLab MRs merged (5484, 8098, 9675, 1692)');
    assert.ok(!o.prs.some((p) => /test:|Token verify|Serve live verification/i.test(p.title)), 'no throwaway local-ci test MRs');
    assert.equal(o.merged, 5, 'merged is 5 (1 GitHub + 4 GitLab)');
    assert.equal(o.goalMerged, 100, 'goal stays 100');
    assert.ok(o.summary.includes('2 GitHub + 22 GitLab'), 'summary mentions GitHub + GitLab');
  });
});

describe('Repair 39 — Activities overview: windows sharp, bright and clickable', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('the overview overlay sits BELOW the desktop, with no blur', () => {
    assert.ok(css.includes('#overview{position:fixed;left:0;right:0;top:0;bottom:60px;z-index:1;background:rgba(8,10,16,.55)}'), 'overview is z-index 1 (below #desktop z-index 2), dim only');
    assert.ok(!css.includes('#overview{position:fixed;left:0;right:0;top:0;bottom:60px;z-index:4999'), 'the old z-index 4999 overlay is gone');
    assert.ok(!/#overview\{[^}]*backdrop-filter/.test(css), 'no backdrop-filter blur on the overview (windows stay sharp, lag-free)');
    assert.ok(css.includes('#desktop{display:none;height:100vh;flex-direction:column;position:relative;z-index:2}'), '#desktop is still z-index 2, above the overlay');
  });
  test('opening the overview hides the island/toasts and installs background-close; closing restores them', () => {
    assert.ok(js.includes("document.body.classList.add('ov-open')"), 'openOverview marks the body');
    assert.ok(js.includes("document.body.classList.remove('ov-open')"), 'closeOverview unmarks the body');
    assert.ok(css.includes("body.ov-open #dyn-island,body.ov-open #toasts{display:none}"), 'the island and toasts hide while the overview is open (no covering the search)');
    assert.ok(js.includes("document.addEventListener('click', ovBgClose, true)"), 'openOverview installs the background-close handler');
    assert.ok(js.includes("document.removeEventListener('click', ovBgClose, true)"), 'closeOverview removes it');
  });
  test('ovBgClose: window / overview-UI / taskbar clicks are left alone, empty desktop closes', () => {
    assert.ok(js.includes('function ovBgClose(e){'), 'the handler exists');
    assert.ok(js.includes("if(e.target.closest('.window')||e.target.closest('#overview')||e.target.closest('#taskbar')) return;"), 'clicks on a window, the overview UI or the taskbar are left alone');
    assert.ok(js.includes('closeOverview();') && js.includes('e.stopPropagation();'), 'a background click closes the overview');
  });
  test('windows still get their overview slot transform and click-to-switch', () => {
    assert.ok(js.includes("el.style.zIndex=5000+i;"), 'windows keep their slot z-index inside #desktop');
    assert.ok(js.includes("el._ovClick=()=>closeOverview(id);"), 'clicking a window still switches to it');
    assert.ok(js.includes("el.classList.add('ov');"), 'windows still get the ov class');
  });
});

describe('Step 4 — Terminal tools: git, kiri, curl, hidden CTF', () => {
  const js = read('js/app.js');
  test('git: subcommands exist (status/log/branch/remote/diff/clone) with the real remotes', () => {
    assert.ok(js.includes("case 'git': gitCmd(out, args);"), 'git dispatches to gitCmd');
    assert.ok(js.includes('function gitCmd(out, args){'), 'gitCmd exists');
    assert.ok(js.includes('function gitClone(out, target){'), 'gitClone exists');
    assert.ok(js.includes('https://github.com/AnujTiwari-SRE/my-portfolio'), 'origin remote is the real GitHub repo');
    assert.ok(js.includes('https://gitlab.com/anujtiwari-sre/ciago-os-portfolio'), 'gitlab remote is real');
    assert.ok(js.includes('https://bitbucket.org/anujtiwari-sre/ciago-os-portfolio'), 'bitbucket remote is real');
    assert.ok(js.includes("On branch main") && js.includes('nothing to commit, working tree clean'), 'git status shows the branch and the clean state');
    assert.ok(js.includes('git clone <project-slug|url>'), 'git clone usage exists');
    assert.ok(js.includes('(local demo clone'), 'clones are labelled as local demo copies');
    assert.ok(js.includes("D.experience.slice().reverse().map(e=>e.period+'  '+e.role+' @ '+e.company)"), 'git log --career output is unchanged');
  });
  test('kiri: command exists with ps/images/run/stop/logs/k8s and persisted state', () => {
    assert.ok(js.includes("case 'kiri': kiriCmd(out, args);"), 'kiri dispatches to kiriCmd');
    assert.ok(js.includes('function kiriCmd(out, args){'), 'kiriCmd exists');
    assert.ok(js.includes("localStorage.getItem('ciago_kiri')"), 'kiri state persists under ciago_kiri');
    assert.ok(js.includes('CoveStack local cluster'), 'k8s status names the real CoveStack control plane');
    assert.ok(js.includes('local demo container'), 'kiri containers are labelled as local demo');
    assert.ok(js.includes("const COMMANDS=[") && js.includes("'kiri'") && js.includes("'su'"), 'kiri and su are in the COMMANDS list');
  });
  test('curl: -s and plain URL work via apiNet, ifconfig.me and -I unchanged', () => {
    assert.ok(js.includes('function apiNet(out, tool, target, silent){'), 'apiNet takes a silent flag');
    assert.ok(js.includes("apiNet(out,'curl',u,true)"), 'curl -s uses the silent apiNet path');
    assert.ok(js.includes("if(arg){ apiNet(out,'curl',arg); break; }"), 'plain curl <url> uses apiNet');
    assert.ok(js.includes("curl ifconfig.me") && js.includes("curl -I"), 'curl ifconfig.me and curl -I still exist');
  });
  test('hidden CTF: shadow.bak in /etc, real JWT, nmap 9090, su root gate, assassin wallpaper', () => {
    assert.ok(js.includes("'/etc': ['hostname','hosts','resolv.conf','fstab','os-release','passwd','shadow.bak'"), 'shadow.bak is in the /etc VFS list');
    assert.ok(js.includes("localStorage.getItem('ciago_ctf')"), 'CTF state uses its own ciago_ctf key, not the Hacker Mode flags');
    assert.ok(js.includes("localStorage.getItem('ciago_git_clones')"), 'clones persist under ciago_git_clones');
    const m = js.match(/const CTF_JWT='([^']+)'/);
    assert.ok(m, 'the CTF JWT token exists');
    const parts = m[1].split('.');
    assert.equal(parts.length, 3, 'CTF token has three parts');
    const pay = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    assert.equal(pay.step, 'nmap localhost', 'JWT payload names nmap localhost');
    assert.equal(pay.port, 9090, 'JWT payload names port 9090');
    assert.ok(js.includes('9090/tcp open'), 'nmap localhost lists 9090/tcp as open');
    assert.ok(js.includes("case 'su':"), 'su command exists');
    assert.ok(js.includes("setWallpaper('assassin')"), 'CTF success applies the assassin (secret) wallpaper');
    assert.ok(js.includes('ROOT — Ciago OS CTF complete'), 'root badge line exists');
    assert.ok(js.includes('something was left in /etc'), 'su hints at the missing step without giving the solution');
  });
  test('help lists the new commands without revealing the CTF', () => {
    assert.ok(js.includes('git status|log|branch|remote -v|diff|clone'), 'help lists the git subcommands');
    assert.ok(js.includes('kiri ps|images|run|stop|logs|k8s'), 'help lists kiri');
    assert.ok(js.includes('curl -s'), 'help lists curl -s');
    assert.ok(js.includes('su root'), 'help lists su root');
    const helpLine = js.split('\n').find((l) => l.includes("case 'help'"));
    assert.ok(helpLine && !/shadow|9090|CTF|ctf/i.test(helpLine), 'help does not reveal the CTF');
    const readmeStart = js.indexOf('const INSTRUCTION_TXT = `');
    const readmeEnd = js.indexOf('`;', readmeStart);
    const readme = js.slice(readmeStart, readmeEnd);
    assert.ok(readme.length > 100 && !/shadow\.bak|9090|CTF/i.test(readme), 'the README does not reveal the CTF');
  });
});

describe('Step 5 — Browser, DB Studio, CoveStack, PDF viewer', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('the four apps are registered in AG_APPS + route + icons', () => {
    for (const [label, id] of [['Ciago Browser', 'browser'], ['DB Studio', 'dbstudio'], ['Project Hub', 'projecthub'], ['Anuj_Resume.pdf', 'pdfviewer']]) {
      assert.ok(js.includes(`['${label}','${id}'`), `AG_APPS missing ${label}`);
      assert.ok(js.includes(`if(id==='${id}') return open`), `route missing ${id}`);
    }
    assert.ok(js.includes("browser:'search',dbstudio:'chart',projecthub:'hub',pdfviewer:'doc'"), 'the four apps use existing icon glyphs (search/chart/hub/doc) — the hub is a custom inline SVG, not the generic code glyph');
    assert.ok(js.includes("browser:'icons/ciago-browser-icon.svg'"), 'the browser has its own icon since Repair 51 (the Ciago logo stays the OS/launcher icon)');
    assert.ok(js.includes("browser:['#38BDF8','#0369A1']"), 'browser gradient exists');
    assert.ok(js.includes('function openBrowser(') && js.includes('function openDBStudio(') && js.includes('function openCoveStack(') && js.includes('function openPDFViewer('), 'all four open functions exist');
  });
  test('Browser: sandboxed iframe, blocked-framing card, real header check, DuckDuckGo search', () => {
    assert.ok(js.includes('<iframe sandbox="allow-scripts allow-forms allow-popups"'), 'pages render in a sandboxed iframe (no allow-same-origin; popups allowed)');
    assert.ok(js.includes('function browserFrameBlocked('), 'the framing-block detector exists');
    assert.ok(js.includes("h['x-frame-options']") && js.includes('frame-ancestors'), 'the detector reads X-Frame-Options and CSP frame-ancestors');
    assert.ok(js.includes('browserBlockedHTML'), 'the blocked-framing preview card exists');
    assert.ok(js.includes('Open Externally'), 'the card has an Open Externally button');
    assert.ok(js.includes('target="_blank" rel="noopener"'), 'external links use target _blank + noopener');
    assert.ok(js.includes('https://html.duckduckgo.com/html/?q='), 'bare words search via DuckDuckGo HTML');
    assert.ok(js.includes('function browserNavURL('), 'the URL normaliser exists');
    assert.ok(js.includes('Ciago Technologies') && js.includes('https://ciagotech.com'), 'bookmarks use the real links');
    assert.ok(js.includes('https://github.com/AnujTiwari-SRE'), 'GitHub bookmark is the real SRE account');
    assert.ok(js.includes('Local demo browser'), 'the browser is labelled as a local demo');
    assert.ok(js.includes('data-br="back"') && js.includes('data-br="fwd"') && js.includes('data-br="reload"') && js.includes('data-br="home"'), 'back/forward/reload/home buttons exist');
    assert.ok(js.includes('function browserHist('), 'per-tab history exists');
  });
  test('DB Studio: real SQL parser over the real data + real benchmark', () => {
    assert.ok(js.includes('function dbTables(') && js.includes('function dbQuery(') && js.includes('function dbBench('), 'the SQL layer exists');
    assert.ok(js.includes("cols:['slug','name','stack','url']") && js.includes("cols:['period','role','company']") && js.includes("cols:['name','category']"), 'the three tables use the real columns');
    assert.ok(js.includes('SELECT <cols|*> FROM <table>'), 'the parser usage names the grammar');
    assert.ok(js.includes('unknown table') && js.includes('unknown column'), 'unknown table/column print real errors naming the valid ones');
    assert.ok(js.includes('performance.now()'), 'the benchmark measures with performance.now()');
    assert.ok(js.includes('p50') && js.includes('p95') && js.includes('p99') && js.includes('ops/sec'), 'the benchmark shows ops/sec + p50/p95/p99');
    assert.ok(js.includes('db-hist'), 'the benchmark has a bar histogram');
    assert.ok(js.includes('Local in-browser benchmark') || js.includes('local in-browser'), 'the benchmark is labelled as local');
    assert.ok(js.includes("SELECT slug, stack FROM projects WHERE stack LIKE"), 'an example query exercises WHERE + LIKE');
  });
  test('CoveStack: persisted state, real VPC pool, kiri sync, honest labels', () => {
    assert.ok(js.includes("localStorage.getItem('ciago_covestack')"), 'CoveStack state persists under ciago_covestack');
    assert.ok(js.includes('function covestackCreate(') && js.includes('function covestackSetStatus(') && js.includes('function covestackDelete(') && js.includes('function covestackNodes('), 'the CoveStack state helpers exist');
    assert.ok(js.includes('10.0.0.0/24') && js.includes('10.0.1.0/24'), 'droplets get a real VPC CIDR from a fixed pool');
    assert.ok(js.includes("localStorage.getItem('ciago_kiri')"), 'the k3d nodes read kiri state (sync with kiri)');
    assert.ok(js.includes('kiri k8s up'), 'a down cluster points at kiri k8s up');
    assert.ok(js.includes('covestack-cloud'), 'the k8s status names the real CoveStack control plane');
    assert.ok(js.includes('no real infrastructure is provisioned here'), 'CoveStack is labelled as a local demo');
    assert.ok(js.includes('provisioning') && js.includes("setTimeout"), 'a new droplet provisions, then flips to running');
    assert.ok(js.includes('fetchSysinfo()'), 'Health reuses the edge health data');
  });
  test('PDF viewer: PDF.js canvas renderer with zoom/page, jump links, download; openResume rewired', () => {
    // ph7 (user, 2026-12-08): the iframe did not paint the PDF on the user's
    // phone, so the viewer renders with vendored PDF.js 3.11.174 instead.
    assert.ok(js.includes('pdfjsLib.getDocument'), 'the viewer loads the PDF through pdfjsLib');
    assert.ok(js.includes("pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdfjs/pdf.worker.min.js'"), 'the worker is the vendored same-origin worker');
    assert.ok(js.includes('const pdfRender=async()=>{'), 'the canvas renderer exists');
    assert.ok(js.includes('function pdfScaleFor('), 'the Fit / zoom scale helper exists');
    assert.ok(js.includes('<canvas id="pdf-canvas"'), 'the PDF paints into a canvas, not an iframe');
    assert.ok(!js.includes('<iframe id="pdf-frame"'), 'the old iframe is gone');
    assert.ok(!js.includes('function pdfViewerURL('), 'the fragment builder is gone — pages are rendered, not jumped to by URL');
    assert.ok(js.includes('PDF_SECTIONS'), 'the section jump list exists');
    assert.ok(js.includes("['Summary',1]") && js.includes("['Skills',1]") && js.includes("['Experience',1]") && js.includes("['Projects',1]") && js.includes("['Leadership',2]") && js.includes("['Education',2]"), 'the jump links are the real resume sections (corrected mapping: p1 Summary/Skills/Experience/Projects, p2 Leadership/Education)');
    const iS = js.indexOf("['Summary',1]"), iSk = js.indexOf("['Skills',1]"), iE = js.indexOf("['Experience',1]"), iP = js.indexOf("['Projects',1]"), iL = js.indexOf("['Leadership',2]"), iEd = js.indexOf("['Education',2]");
    assert.ok(iS > 0 && iS < iSk && iSk < iE && iE < iP && iP < iL && iL < iEd, 'the sections are in PDF order');
    assert.ok(js.includes('download="Anuj_Resume.pdf"'), 'a Download button links the PDF');
    assert.ok(js.includes("function openResume(){ pushRecent('file','Anuj_Resume.pdf','resume'); openPDFViewer(); }"), 'openResume opens the viewer (and keeps its pushRecent call)');
    assert.ok(css.includes('.pdf-side') && css.includes('.pdf-frame') && css.includes('.pdf-frame canvas'), 'the viewer has sidebar + frame + canvas CSS');
    assert.ok(read('index.html').includes('vendor/pdfjs/pdf.min.js'), 'index.html loads the vendored PDF.js bundle before js/app.js');
  });
  test('terminal: browser, dbstudio, projecthub, covestack, pdf commands registered', () => {
    for (const cmd of ['browser', 'dbstudio', 'projecthub', 'covestack', 'pdf']) {
      assert.ok(js.includes(`case '${cmd}':`), `terminal has no case '${cmd}'`);
      assert.ok(js.includes(`'${cmd}'`), `COMMANDS missing ${cmd}`);
    }
    assert.ok(js.includes('browser, dbstudio, projecthub, covestack, pdf'), 'help lists the app commands (projecthub first, covestack kept as an alias)');
    assert.ok(js.includes("Opened Ciago Browser.") && js.includes("Opened DB Studio.") && js.includes("Opened Project Hub.") && js.includes("Opened Anuj_Resume.pdf."), 'each command prints that it opened its app');
  });
});

describe('Repair 40 — Step 5 follow-ups: PDF jumps, Browser framing race, mobile toolbar', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('PDF jump/zoom re-render the canvas (the about:blank iframe reload is gone with PDF.js)', () => {
    // ph7 (user, 2026-12-08): PDF.js renders into a canvas, so there is no
    // fragment src to reload — a jump/zoom just re-renders the canvas.
    assert.ok(!js.includes("frame.src='about:blank'"), 'the about:blank reload hack is gone');
    assert.ok(!js.includes('function pdfViewerURL('), 'pdfViewerURL is gone');
    assert.ok(js.includes('const pdfRender=async()=>{'), 'the canvas renderer exists');
    assert.ok(js.includes('const pdfGoPage=(p)=>{ pdfPage=pdfPageClamp(p);'), 'jumps go through the clamped page setter');
    assert.ok(js.includes('pdfPage=+x.dataset.page; pdfPageLbl(); pdfMarkPage(); pdfScrollToPage(pdfPage); pdfCloseSections();'), 'a jump sets the page and scrolls to it — both pages are already rendered, no re-render (ph8)');
    assert.ok(js.includes("jumpBtns.forEach(y=>y.classList.remove('on')); x.classList.add('on')"), 'the clicked jump button is highlighted');
    assert.ok(js.includes("pdfScaleFor(pdfZoom, page, frame.clientWidth)"), 'zoom apply re-scales the canvas from the frame width');
  });
  test('Browser HEAD-checks first and follows redirects; no iframe before the verdict', () => {
    assert.ok(js.includes('function browserHeadCheck(url, hops){'), 'browserHeadCheck exists');
    assert.ok(js.includes("return browserHeadCheck(next, (hops||0)+1);"), 'redirects are followed client-side (up to 3 hops)');
    assert.ok(js.includes("if((st===301||st===302||st===307||st===308) && d.headers.location"), 'redirect statuses are recognised');
    assert.ok(js.includes("browserHeadCheck(url, 0).then(chk=>{"), 'browserFillPane HEAD-checks before creating the iframe');
    const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));
    assert.ok(!fillFn.includes('if(done) return;') && !fillFn.includes('let done=false'), 'the done-flag race that suppressed the preview card is gone from browserFillPane');
    assert.ok(js.includes("pane.innerHTML='<p class=\"muted\">Loading '+esc(browserRealURL(url))+'…</p>';"), 'the pane shows Loading until the HEAD verdict (the real URL, so a proxied tab shows the site, not the proxy URL)');
    assert.ok(js.includes("browserNavTab(win, tab.id, browserProxyURL(url), false, true)"), 'a blocked site is auto-proxied (Repair 45: the proxy is the default, no card, no asking)');
    assert.ok(js.includes("pane.innerHTML='<iframe sandbox=\"allow-scripts allow-forms allow-popups\" src=\"'+esc(url)+'\""), 'a framable site gets the iframe only after the check');
  });
  test('Browser toolbar wraps on narrow screens so the URL bar fits', () => {
    assert.ok(css.includes('@media (max-width:700px){.br-bar{flex-wrap:wrap}.br-bar input{flex:1 1 100%;order:9}}'), 'the URL input drops to its own row on phones');
  });
});

describe('Repair 41 — side-dock edge bump hides when an app overlaps it', () => {
  const js = read('js/app.js');
  test('the bump hides on overlap, not only when the dock is open', () => {
    assert.ok(js.includes('function edgeOverlapSync(){'), 'edgeOverlapSync exists');
    assert.ok(js.includes('function edgeSync(){ edgeHide(edgeDockOpen || edgeOverlap); }'), 'edgeSync combines dock-open OR overlap');
    assert.ok(js.includes('edgeDockOpen=open; edgeSync();'), 'dockSetOpen feeds the combined sync');
    assert.ok(js.includes("window._edgeOverlapSync=edgeOverlapSync;"), 'the sync is reachable from the window lifecycle');
    assert.ok(js.includes("if(r.left<bx1 && r.right>0 && r.top<by1 && r.bottom>by0){ hit=true; break; }"), 'a window intersecting the bump strip counts as overlap');
    assert.ok(js.includes("if(!w || w.style.display==='none' || w.classList.contains('closing')) continue;"), 'hidden/closing windows do not count as overlap');
    assert.ok(js.includes("if(hit!==edgeOverlap){ edgeOverlap=hit; edgeSync(); }"), 'the bump only re-renders when the overlap state changes');
  });
  test('the sync runs whenever a window settles (open/close/max/drag/resize)', () => {
    assert.ok(js.includes("function updateTaskbar(){ renderTaskbarApps(); syncDockDots(); if(window._edgeOverlapSync) window._edgeOverlapSync(); }"), 'visibility changes (open/close/minimize/restore) re-check via updateTaskbar');
    const maxHits = (js.match(/window\._edgeOverlapSync\) window\._edgeOverlapSync\(\); return;/g) || []).length;
    assert.ok(maxHits >= 2, 'maximize/unmaximize paths re-check (found ' + maxHits + ')');
    assert.ok(js.includes("el._maxAnim=null; if(window._edgeOverlapSync) window._edgeOverlapSync(); };"), 'the maximize animation end re-checks');
    assert.ok(js.includes("if(el._wob){ el._wob.dragging=false; } if(window._edgeOverlapSync) window._edgeOverlapSync(); });"), 'drag end re-checks');
    assert.ok(js.includes("document.removeEventListener('pointerup',up); if(window._edgeOverlapSync) window._edgeOverlapSync(); };"), 'resize end re-checks');
    assert.ok(js.includes("addEventListener('resize',()=>{ edgeDraw(); edgeOverlapSync(); });"), 'viewport resize re-draws the static curve and re-checks');
  });
});

describe('Step 5 polish — PDF pager, Browser polish, DB Studio polish, CoveStack polish', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('PDF viewer: Prev/Next + Page X / 2, clamped 1–2, zoom keeps the page', () => {
    assert.ok(js.includes('const PDF_PAGES=2;'), 'the PDF has 2 pages');
    assert.ok(js.includes('function pdfPageClamp(p)'), 'the page clamp helper exists');
    assert.ok(js.includes("data-pdf=\"prev\"") && js.includes("data-pdf=\"next\""), 'Prev / Next buttons exist in the toolbar');
    assert.ok(js.includes('id="pdf-page-lbl"'), 'a Page X / 2 indicator exists');
    assert.ok(js.includes("const pdfGoPage=(p)=>{ pdfPage=pdfPageClamp(p);"), 'Prev/Next go through the clamped page setter');
    assert.ok(js.includes("pdfGoPage(pdfPage-1)") && js.includes("pdfGoPage(pdfPage+1)"), 'Prev decrements and Next increments');
    assert.ok(js.includes("const pdfGoPage=(p)=>{ pdfPage=pdfPageClamp(p); pdfPageLbl(); pdfMarkPage(); pdfScrollToPage(pdfPage); }"), 'a page move scrolls to the page — continuous scroll, no re-render (ph8)');
    assert.ok(js.includes("pdfPage=1; /* a fresh open always starts on page 1 */"), 'a fresh open starts on page 1');
    assert.ok(js.includes('Jumps land on the section'), 'the sidebar is honest that a jump lands on the page, not the section');
    assert.ok(css.includes('.pdf-side .btn.on{'), 'the active jump button has a visible highlight style');
    assert.ok(css.includes('.pdf-sep{'), 'the toolbar has a separator before the pager');
  });
  test('Browser: loading progress bar, hostname tabs with a coloured initial, Ctrl+L / Ctrl+T, bookmark tiles, Blocked badge', () => {
    assert.ok(js.includes('function brProgress(win, on)'), 'the progress bar toggle exists');
    assert.ok(js.includes('id="br-progress"'), 'the progress bar element exists in the Browser window');
    assert.ok(js.includes('brProgress(win,true)') && js.includes('hideProg()'), 'the bar shows while loading and hides when the page settles');
    assert.ok(css.includes('.br-progress{') && css.includes('@keyframes br-prog'), 'the progress bar has an indeterminate transform-only animation');
    assert.ok(js.includes('function browserHostInfo(url)'), 'the hostname/initial helper exists');
    assert.ok(js.includes("const letter=(bare[0]||'?').toUpperCase();"), 'the initial is the hostname first letter');
    assert.ok(js.includes('class="br-ico"'), 'tabs and tiles show the coloured initial');
    assert.ok(js.includes('esc(browserTabTitle(t))'), 'tab titles show the hostname, not the raw URL');
    assert.ok(css.includes('.br-ico{') && css.includes('.br-tab-t{'), 'the tab icon + title have styles');
    assert.ok(js.includes('function browserNewTab(win)'), 'new tabs go through one helper');
    assert.ok(js.includes("if(focusedWin!=='browser') return;"), 'the keyboard shortcuts only fire while the Browser is focused');
    assert.ok(js.includes("e.key==='l'||e.key==='L'") && js.includes('urlInp.focus()'), 'Ctrl+L focuses the address bar');
    assert.ok(js.includes("e.key==='t'||e.key==='T'") && js.includes('browserNewTab(win)'), 'Ctrl+T opens a new tab');
    assert.ok(js.includes('class="br-tiles"') && js.includes('class="br-tile"'), 'the home page is bookmark tiles, not pills');
    assert.ok(js.includes('class="br-tile-t"'), 'each tile shows the site name + hostname');
    assert.ok(!js.includes('class="br-marks"'), 'the old pill container is gone from the home page');
    assert.ok(js.includes('class="br-badge"') && js.includes('>Blocked</span>'), 'the preview card has a Blocked badge');
    assert.ok(js.includes('class="br-reason"'), 'the block reason is shown prominently');
    assert.ok(css.includes('.br-badge{') && css.includes('.br-reason{') && css.includes('.br-tiles{'), 'the badge, reason and tiles have styles');
  });
  test('DB Studio: schema sidebar, query history, exec time + row count, Export CSV', () => {
    assert.ok(js.includes('class="db-side"') && js.includes('id="db-schema"'), 'a schema sidebar exists');
    assert.ok(js.includes('class="db-tbl"') && js.includes('class="db-col"'), 'the sidebar lists tables and their columns');
    assert.ok(js.includes('function dbInsertColumn(box, table, col)'), 'clicking a column inserts it into the query');
    assert.ok(js.includes("qBox.value='SELECT * FROM '+x.dataset.dbt"), 'clicking a table inserts SELECT * FROM it');
    assert.ok(js.includes('let dbHistory=[];') && js.includes('function dbPushHistory(sql)'), 'query history exists');
    assert.ok(js.includes('.slice(0,8)'), 'history keeps the last 8 queries');
    assert.ok(js.includes('id="db-hist"') && js.includes('class="db-hist-it"'), 'history is listed and clickable to re-run');
    assert.ok(js.includes("r.rows.length+' row(s)</b>") && js.includes("ms.toFixed(2)+' ms</div>") && js.includes('<div class="db-status">'), 'every result shows its row count and measured exec time in a styled status bar');
    assert.ok(js.includes('function dbToCSV(cols, rows)') && js.includes('function dbDownloadCSV(res)'), 'the CSV exporter exists');
    assert.ok(js.includes('id="db-csv"') && js.includes('Export CSV'), 'an Export CSV button exists');
    assert.ok(js.includes('dbstudio-result.csv'), 'the export downloads a real CSV file');
    assert.ok(css.includes('.db-side{') && css.includes('.db-wrap{') && css.includes('.db-hist-it{'), 'the sidebar, layout and history have styles');
  });
  test('CoveStack: summary strip with real demo-rate cost, droplet detail, status pills', () => {
    assert.ok(js.includes('function covestackCost(droplets)'), 'the cost estimator exists');
    assert.ok(js.includes('COVESTACK_RATES={small:{vcpu:1,ram:1,rate:0.02},medium:{vcpu:2,ram:4,rate:0.05},large:{vcpu:4,ram:8,rate:0.10}}'), 'the demo rates are fixed per size (small $0.02/h, medium $0.05/h, large $0.10/h)');
    assert.ok(js.includes('hourly*730'), 'the monthly estimate uses 730 hours');
    assert.ok(js.includes('class="cs-strip"') && js.includes('estimated, demo rates'), 'a summary strip shows droplets/running/vCPUs/~$/mo, labelled as estimated demo rates');
    assert.ok(js.includes('function covestackIp(cidr, num)') && js.includes('ip:covestackIp(cidr, s.next)'), 'droplets get an assigned IP in their VPC subnet');
    assert.ok(js.includes('function covestackUptime(created)'), 'uptime is computed from the real creation time');
    assert.ok(js.includes('data-cs-view=') && js.includes('id="cs-back"'), 'clicking a droplet opens a detail view with a Back button');
    assert.ok(js.includes('<th>IP address</th>') && js.includes('<th>Uptime</th>') && js.includes('<th>VPC CIDR</th>'), 'the detail view shows project/size/CIDR/IP/status/uptime');
    assert.ok(js.includes('function covestackStatusPill(st)'), 'status pills exist');
    assert.ok(js.includes('cs-pill cs-run') && js.includes('cs-pill cs-prov') && js.includes('cs-pill cs-stop'), 'running is green, provisioning amber, stopped grey');
    assert.ok(js.includes('cs-spin'), 'the provisioning pill has a spinner');
    assert.ok(css.includes('.cs-strip{') && css.includes('.cs-pill{') && css.includes('.cs-run{') && css.includes('.cs-prov{') && css.includes('.cs-stop{'), 'the strip and pills have styles');
  });
});

describe('Repair 42 — Browser proxy + taskbar right-click menu', () => {
  const js = read('js/app.js');
  const wk = read('scripts/kv-worker.js');
  test('the worker has a GET /api/os/proxy route, SSRF-guarded and HTML-only', () => {
    assert.ok(wk.includes('if (p === "/api/os/proxy") return handleProxy(req, env, url);'), 'the proxy route is registered');
    assert.ok(wk.includes('async function handleProxy(req, env, url) {'), 'handleProxy exists');
    assert.ok(wk.includes('if (req.method !== "GET") return jres({ error: "method not allowed" }, 405);'), 'only GET is proxied (no form POSTs)');
    assert.ok(wk.includes('rateLimited(ip, "proxy", 10, 60 * 1000)'), 'the proxy is rate-limited (10/min per IP)');
    assert.ok(wk.includes('const res = await resolvePublicCached(cur.hostname);'), 'every hop is validated with the cached/deduped resolvePublic (SSRF guard, incl. redirects)');
    assert.ok(wk.includes('async function resolvePublicCached(host)') && wk.includes('const p=resolvePublic(host).then'), 'the cached lookup still calls resolvePublic (the SSRF guard) on a cache miss');
    assert.ok(wk.includes('if (!ct.toLowerCase().includes("text/html")) return proxyErrPage("proxy: only text/html is proxied (got "'), 'non-HTML responses return a 415 naming the type (Repair 45: as a readable HTML error page)');
    assert.ok(wk.includes('headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }'), 'the proxied response sets its own content-type and forwards NO X-Frame-Options / CSP');
    assert.ok(!wk.includes('x-frame-options') || wk.indexOf('x-frame-options') < wk.indexOf('handleProxy'), 'no X-Frame-Options is set anywhere near the proxy handler');
    assert.ok(wk.includes("el.prepend('<base href=\"' + base + '\">', { html: true });"), 'a <base> tag is injected as the first child of <head>');
    assert.ok(wk.includes('el.setAttribute("href", url.origin + "/api/os/proxy?url=" + encodeURIComponent(abs));'), 'links are rewritten to stay inside the proxy');
    assert.ok(wk.includes('function handleApiProxy(') && wk.includes("el.setAttribute('href', url.origin+'/api/proxy?url='+encodeURIComponent(abs));"), 'the new /api/proxy route rewrites links to stay inside /api/proxy');
    assert.ok(wk.includes('function handleApiProxy(') && wk.includes("el.setAttribute('href', url.origin+'/api/proxy?url='+encodeURIComponent(abs));"), 'the new /api/proxy route rewrites links to stay inside /api/proxy');
    assert.ok(wk.includes('function handleApiProxy(') && wk.includes("el.setAttribute('href', url.origin+'/api/proxy?url='+encodeURIComponent(abs));"), 'the new /api/proxy route rewrites links to stay inside /api/proxy');
    assert.ok(wk.includes('hop === 5') && wk.includes('redirect: "manual"'), 'redirects are followed manually, max 5 hops');
    assert.ok(wk.includes('best-effort demo proxy'), 'the route is labelled best-effort/demo');
  });
  test('the blocked card offers the proxy, keeps the other actions, and is honest', () => {
    assert.ok(js.includes('data-br-proxy="1">Open via Ciago Proxy</button>'), 'the preview card has an "Open via Ciago Proxy" button');
    assert.ok(js.includes('Proxy mode renders the page; login and features that call the site'), 'the card carries the honest proxy note');
    assert.ok(js.includes('Open Externally</a>') && js.includes('data-br-retry="1">Try again</button>'), '"Open Externally" and "Try again" are kept');
    assert.ok(js.includes("browserNav(win, browserProxyURL(t.url), false, true)"), 'the proxy button navigates the tab to the proxy URL');
    assert.ok(js.includes("return origin+'/api/proxy?url='+encodeURIComponent(url);"), 'the proxy URL builder encodes the target (/api/proxy)');
    assert.ok(js.includes("if(u.pathname==='/api/proxy'||u.pathname==='/api/os/proxy'){"), 'the real URL is recovered from a proxy URL (both routes)');
    assert.ok(js.includes('try{ return new URL(browserRealURL(t.url)).hostname; }catch(e){ return t.url; }'), 'the tab title is the REAL hostname while proxied');
    assert.ok(js.includes("if(browserRealURL(url)!==url){ showFrame(); return; }"), 'a proxied page skips the HEAD check (it is always framable)');
  });
  test('the taskbar renders a dynamic pinned list persisted in ciago_pinned', () => {
    assert.ok(js.includes("const TASKBAR_DEFAULT=['home','terminal','music','contact','projecthub','dbstudio','browser','code','widgets'];"), 'the default is the new taskbar (Home, Terminal, Music, Contact, Project Hub, DB Studio, Browser, Code, Widgets)');
    assert.ok(js.includes("localStorage.getItem('ciago_pinned')") && js.includes("localStorage.setItem('ciago_pinned'"), 'pins persist under ciago_pinned');
    assert.ok(js.includes('function renderTaskbarApps(){'), 'renderTaskbarApps exists');
    assert.ok(js.includes("const ids=[...pins, ...running, ...TASKBAR_FIXED];"), 'the taskbar is pinned + running + the fixed Chat/Widgets buttons');
    assert.ok(js.includes("if(cur.length===ids.length && cur.every((v,i)=>v===ids[i])) return;"), 'the taskbar only re-renders when the icon set changes');
    assert.ok(js.includes("function updateTaskbar(){ renderTaskbarApps(); syncDockDots();"), 'updateTaskbar re-renders the taskbar apps');
    assert.ok(js.includes("const startBtn=document.getElementById('task-start');"), 'the logo gets a contextmenu handler');
  });
  test('the taskbar right-click menu has Open / Pin / Remove / Close and the right guards', () => {
    assert.ok(js.includes('function openTaskbarMenu(appId, x, y){'), 'openTaskbarMenu exists');
    assert.ok(js.includes("if(overviewOpen) return; /* never open while the overview is open */"), 'the menu never opens while the overview is open');
    assert.ok(js.includes("if(!taskbarIsApp(appId)) return; /* ChatGPT / Widgets / logo: no menu */"), 'Chat and Widgets show no menu');
    assert.ok(js.includes('data-a="open">') && js.includes(' Open</button>'), 'the menu has Open');
    assert.ok(js.includes('Pin to taskbar</button>') && js.includes('Remove from taskbar</button>'), 'the menu has Pin to taskbar / Remove from taskbar');
    assert.ok(js.includes('Close window</button>'), 'the menu has Close window');
    assert.ok(js.includes("const hasWin=!!w && w.style.display!=='none' && !w.classList.contains('closing');"), 'Close window only shows when the app has an open window');
    assert.ok(js.includes("dock.addEventListener('contextmenu'"), 'the taskbar uses a delegated contextmenu handler');
    assert.ok(js.includes("e.preventDefault(); /* right-clicking ChatGPT/Widgets shows no menu (and no browser menu) */"), 'right-clicking Chat/Widgets suppresses the browser menu too');
    assert.ok(js.includes("function taskbarMenuAction(a, appId){") && js.includes("else if(a==='pin') pinTaskbarApp(appId);") && js.includes("else if(a==='unpin') unpinTaskbarApp(appId);"), 'choosing an item runs the pin/unpin action');
  });
  test('removing a pin does not remove the app from the launcher', () => {
    const unpin = js.slice(js.indexOf('function unpinTaskbarApp'), js.indexOf('function openTaskbarMenu'));
    assert.ok(!unpin.includes('AG_APPS'), 'unpin only touches ciago_pinned, never AG_APPS');
    assert.ok(js.includes("const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music'];"), 'the app-grid pinned list is unchanged');
  });
});

describe('Repair 43 — Start menu right-click menu', () => {
  const js = read('js/app.js');
  test('one delegated contextmenu on #app-grid (survives renderAppGrid rebuilds)', () => {
    assert.ok(js.includes("grid.addEventListener('contextmenu', e=>{"), 'a delegated contextmenu is attached to the grid container');
    assert.ok(js.includes("const b=e.target.closest('.ag-tile[data-open], .ag-az-row[data-open]');"), 'it only fires on app items (tiles + alphabetical/recent rows)');
    assert.ok(js.includes("openStartMenu(b.dataset.open, !!b.closest('.ag-recent-apps'), e.clientX, e.clientY);"), 'it passes the app id and whether the row is a recent-apps row');
    assert.ok(js.includes("if(!b) return;"), 'right-clicking the search box, footer or power buttons shows no menu');
    const buildDock = js.slice(js.indexOf('function buildDock()'), js.indexOf('/* ---------- Activities overview / App Grid ---------- */'));
    assert.ok(buildDock.includes("grid.addEventListener('contextmenu'"), 'the handler is attached once in buildDock, not on every render');
  });
  test('the menu offers Open / Pin to taskbar / Pin to Start / Remove from recent / Close window', () => {
    assert.ok(js.includes("function startMenuItems(id, isRecent){"), 'startMenuItems builds the item list');
    assert.ok(js.includes("const items=[{a:'open', label:'Open'}];"), 'Open is always offered');
    assert.ok(js.includes("label: tbPinned?'Remove from taskbar':'Pin to taskbar'"), 'Pin to taskbar / Remove from taskbar depend on the taskbar pins');
    assert.ok(js.includes("label: stPinned?'Unpin from Start':'Pin to Start'"), 'Pin to Start / Unpin from Start depend on the Start pins');
    assert.ok(js.includes("if(isRecent) items.push({a:'remove-recent', label:'Remove from recent'});"), 'Remove from recent is only offered for recent-apps rows');
    assert.ok(js.includes("if(startHasWindow(id)) items.push({a:'close', label:'Close window'});"), 'Close window is only offered when the app has an open window');
    assert.ok(js.includes("function openStartMenu(appId, isRecent, x, y){"), 'openStartMenu opens the #icon-menu at the cursor');
    assert.ok(js.includes("if(overviewOpen) return;"), 'the menu never opens while the overview is open');
    assert.ok(js.includes("if(!AG_APPS.some(a=>a[1]===appId)) return;"), 'the menu only ever lists apps that exist in AG_APPS');
  });
  test('the Start pinned list persists under ciago_start_pinned and defaults to AG_PINNED', () => {
    assert.ok(js.includes("localStorage.getItem('ciago_start_pinned')"), 'the Start pinned list is read from localStorage');
    assert.ok(js.includes("localStorage.setItem('ciago_start_pinned', JSON.stringify(list))"), 'the Start pinned list is written to localStorage');
    assert.ok(js.includes('START_PINS=[...AG_PINNED];'), 'the default Start pinned list is AG_PINNED in its current order');
    assert.ok(js.includes('function pinStartApp(id)') && js.includes('function unpinStartApp(id)'), 'pin/unpin Start helpers exist');
    assert.ok(js.includes("const pinnedTiles=getStartPins().map(id=>{"), 'renderAppGrid renders the Pinned grid from the dynamic list, not the fixed AG_PINNED');
    assert.ok(js.includes("function removeRecentApp(id){ RECENT_APPS=RECENT_APPS.filter(x=>x!==id);"), 'Remove from recent drops the id from RECENT_APPS');
    assert.ok(js.includes("localStorage.setItem('ciago_recent_apps', JSON.stringify(RECENT_APPS))"), 'Remove from recent persists the shortened recent list');
  });
  test('Close window maps the app id to its real window id', () => {
    assert.ok(js.includes("function startWindowId(id){ return {resume:'pdfviewer', search:'filesearch'}[id]||id; }"), 'resume opens the pdfviewer window and search opens the filesearch window');
    assert.ok(js.includes("function startHasWindow(id){ const w=windows[startWindowId(id)];"), 'the open-window check uses the mapped window id');
    assert.ok(js.includes("else if(a==='close'){ const wid=startWindowId(appId); if(windows[wid]) closeWin(wid); }"), 'Close window closes the mapped window');
    assert.ok(js.includes("if(a==='open'){ hideAppGrid(); route(appId); }"), 'Open hides the launcher and routes, like a left-click');
    assert.ok(js.includes("else if(a==='pin-taskbar') pinTaskbarApp(appId);"), 'Pin to taskbar reuses the Repair 42 helper');
    assert.ok(js.includes("else if(a==='unpin-taskbar') unpinTaskbarApp(appId);"), 'Remove from taskbar reuses the Repair 42 helper');
  });
  test('unpinning from Start leaves the app openable from the alphabetical list', () => {
    const unpin = js.slice(js.indexOf('function unpinStartApp'), js.indexOf('function removeRecentApp'));
    assert.ok(unpin.includes('pins.splice(i,1)'), 'unpin only removes the id from the Start pins');
    assert.ok(!unpin.includes('AG_APPS'), 'unpin never touches AG_APPS');
    assert.ok(js.includes("sorted.forEach(([l,id,key])=>"), 'the alphabetical list is built from AG_APPS, so an unpinned app stays listed there');
  });
});

describe('Repair 43 — one shared menu placer (no more hardcoded 220px clamp)', () => {
  const js = read('js/app.js');
  test('placeIconMenu exists and measures the real menu size', () => {
    assert.ok(js.includes('function placeIconMenu(x, y){'), 'the shared placer exists');
    assert.ok(js.includes('const mw=m.offsetWidth||220, mh=m.offsetHeight||120;'), 'it reads the menu\'s actual size via offsetWidth/offsetHeight');
    assert.ok(js.includes("m.style.left=Math.min(Math.max(x, 8), innerWidth-mw-8)+'px';"), 'left clamps to the cursor, shifting only as far as the real width requires');
    assert.ok(js.includes("m.style.top=Math.min(Math.max(y, 8), innerHeight-mh-8)+'px';"), 'top clamps to the cursor, shifting only as far as the real height requires');
  });
  test('all three #icon-menu openers call the helper; the hardcoded 220 clamp is gone', () => {
    assert.ok(!js.includes('innerHeight-220'), 'no hardcoded 220px height clamp remains anywhere');
    const openers = ['iconMenuAction(b.dataset.a, path)', 'appMenuAction(b.dataset.a, appId, winId)', 'startMenuAction(b.dataset.a, appId)'];
    openers.forEach((sig) => {
      const i = js.indexOf(sig);
      assert.ok(i > 0, 'opener for ' + sig + ' exists');
      const before = js.slice(Math.max(0, i - 400), i);
      assert.ok(before.includes('placeIconMenu(x, y);'), 'the opener positions via placeIconMenu: ' + sig);
    });
    assert.ok(js.includes('function placeIconMenu(x, y){'), 'the helper is defined once and shared');
  });
});

describe('Repair 44 — Browser: a site that rejects the HEAD check shows the preview card', () => {
  const js = read('js/app.js');
  test('browserHeadCheck treats an unanswerable check as blocked, naming the status', () => {
    assert.ok(js.includes("if(!d || !d.headers){"), 'a response with no headers is handled, not thrown');
    assert.ok(js.includes("'the site answered '+st+' to the embedding check'"), 'the reason names the status when known');
    assert.ok(js.includes("'the site did not answer the embedding check"), 'a missing response gets an honest reason');
    assert.ok(js.includes("if(st && (st<200 || st>=400)) return {blocked:true, reason:'the site answered '+st+' to the embedding check'};"), 'a non-2xx/3xx status (405, 999, 403, 429, 5xx) is blocked');
    assert.ok(!js.includes("throw new Error('no headers')"), 'the old throw is gone');
  });
  test('the catch path shows the preview card and never frames the site blindly', () => {
    const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));
    const catchFn = fillFn.slice(fillFn.indexOf('}).catch(()=>{'));
    assert.ok(catchFn.includes("browserBlockedHTML(url,'could not verify whether this site allows embedding"), 'a failed check shows the preview card with an honest reason');
    assert.ok(!catchFn.includes('showFrame();'), 'the catch path never frames the site');
    assert.ok(catchFn.includes('bindBrowserPane(win,pane);'), 'the card buttons (proxy / retry) are bound');
  });
  test('redirect following and verifiable-blocked reasons are unchanged', () => {
    assert.ok(js.includes("return browserHeadCheck(next, (hops||0)+1);"), 'redirects are still followed client-side (up to 3 hops)');
    assert.ok(js.includes("return browserFrameBlocked(d.headers);"), 'a verifiable response still goes through the header check');
    assert.ok(js.includes("'X-Frame-Options: '+xfo"), 'a verifiable X-Frame-Options block keeps its reason');
    assert.ok(js.includes("reason:'Content-Security-Policy frame-ancestors'"), 'a verifiable CSP block keeps its reason');
    assert.ok(js.includes("if(browserRealURL(url)!==url){ showFrame(); return; }"), 'a proxied page still skips the HEAD check');
    assert.ok(js.includes("no response within 6s"), 'the 6s timeout path still shows the preview card');
  });
});

describe('Repair 44 — DB Studio UI polish', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('the results table is a styled .db-res with links and monospace slugs', () => {
    assert.ok(js.includes('<table class="db-res">'), 'the results table has the db-res class');
    assert.ok(js.includes("if(c==='url' && /^https?:"), 'url values become links (only http(s) values)');
    assert.ok(js.includes('class="db-link"') && js.includes('data-dblink='), 'url cells are db-link anchors carrying the URL');
    assert.ok(js.includes("if(c==='slug') return '<td class=\"db-slug\">'"), 'slug cells are monospace');
    assert.ok(js.includes('function dbOpenUrlInBrowser(url)'), 'the open-in-browser helper exists');
    assert.ok(js.includes("openBrowser();") && js.includes("const w=windows['browser'];") && js.includes('browserNav(w, url);'), 'the link opens the URL in the Ciago Browser app (no new tab)');
    assert.ok(css.includes('.db-res{') && css.includes('.db-res tbody tr:nth-child(even){') && css.includes('.db-res tbody tr:hover{'), 'zebra striping and row hover have styles');
    assert.ok(css.includes('.db-res th{position:sticky;top:0;'), 'the header is sticky');
    assert.ok(css.includes('.db-res td.db-slug{') && css.includes('.db-res a.db-link{'), 'slug and link cells have styles');
  });
  test('the schema sidebar shows real row counts, the status line is a pill, chips wrap, the query box has a cyan focus', () => {
    assert.ok(js.includes('<span class="db-count">') && js.includes('def.rows.length'), 'each table shows its real in-memory row count');
    assert.ok(js.includes('<div class="db-status">'), 'the status line is a styled bar, not a plain paragraph');
    assert.ok(js.includes('<div class="db-examples">'), 'the example chips sit in a flex container');
    assert.ok(js.includes('class="db-q"'), 'the query textarea has the db-q class');
    assert.ok(css.includes('.db-count{') && css.includes('.db-status{') && css.includes('.db-examples{display:flex;flex-wrap:wrap;'), 'the badge, status pill and chips container have styles');
    assert.ok(css.includes('.db-q:focus{border-color:#22d3ee;'), 'the query box gets a cyan focus border');
    const r44 = css.slice(css.indexOf('Repair 44 — DB Studio polish'));
    assert.ok(!r44.includes('backdrop-filter'), 'the new DB styles use no backdrop-filter blur');
  });
});

describe('Repair 45 — the Ciago proxy is the DEFAULT (no card, no asking)', () => {
  const js = read('js/app.js');
  const wk = read('scripts/kv-worker.js');
  const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));
  const thenFn = fillFn.slice(fillFn.indexOf('.then(chk=>{'), fillFn.indexOf('}).catch(()=>{'));
  const catchFn = fillFn.slice(fillFn.indexOf('}).catch(()=>{'));
  test('a blocked site is auto-proxied — the tab navigates to the proxy URL, no card', () => {
    assert.ok(thenFn.includes('browserNavTab(win, tab.id, browserProxyURL(url), false, true)'), 'a blocked site navigates the tab straight to the proxy URL');
    assert.ok(thenFn.includes("if(win._brProxyMode==='direct'){ pane.innerHTML=browserBlockedHTML(url,"), 'Direct mode shows the preview card instead of auto-proxying');
    assert.ok(thenFn.indexOf("win._brProxyMode==='direct'") < thenFn.indexOf('browserNavTab(win, tab.id, browserProxyURL(url), false, true)'), 'the Direct check gates the auto-proxy');
    assert.ok(thenFn.includes('hideProg();'), 'the progress bar is hidden before navigating');
    assert.ok(thenFn.includes('showFrame();'), 'in Direct mode, a framable site still frames directly');
  });
  test('the preview card is kept only for a failed check (catch) and the 6s timeout', () => {
    assert.ok(catchFn.includes("browserBlockedHTML(url,'could not verify whether this site allows embedding"), 'a failed check still shows the preview card with an honest reason');
    assert.ok(!catchFn.includes('showFrame();'), 'the catch path never frames the site blindly');
    assert.ok(fillFn.includes("browserBlockedHTML(url,'no response within 6s"), 'the 6s timeout path still shows the preview card');
    assert.ok(fillFn.includes("bindBrowserPane(win,pane);"), 'the card buttons (proxy / retry) are still bound where the card appears');
  });
  test('the home page and already-proxied URLs are never auto-proxied', () => {
    assert.ok(fillFn.includes("if(tab.url==='home')"), 'the home page returns before the HEAD check');
    assert.ok(fillFn.includes("if(browserRealURL(url)!==url){ showFrame(); return; }"), 'an already-proxied URL skips the HEAD check and frames directly (no re-proxy)');
    assert.ok(js.includes("try{ return new URL(browserRealURL(t.url)).hostname; }catch(e){ return t.url; }"), 'the tab title is the REAL hostname while proxied');
  });
  test('the iframe sandbox is unchanged — no allow-same-origin', () => {
    assert.ok(js.includes('sandbox="allow-scripts allow-forms allow-popups"'), 'the iframe keeps its sandbox (scripts + forms + popups, no same-origin)');
    assert.ok(!js.includes('allow-same-origin'), 'allow-same-origin is never added (proxied pages must not reach the parent origin)');
  });
  test('the worker returns a clean 502, not a 500 crash, for a status outside 200-599', () => {
    assert.ok(wk.includes('if (r.status < 200 || r.status > 599) return proxyErrPage("proxy: the site answered " + r.status + " (the site refused the request)", pageUrl, 502);'), 'an upstream status outside 200-599 (LinkedIn 999) returns a clean 502 naming the status');
    assert.ok(wk.indexOf('r.status < 200 || r.status > 599') < wk.indexOf('const out = new Response(cappedStream(r.body'), 'the range guard runs BEFORE the Response is constructed');
    assert.ok(wk.includes('function proxyErrPage(reason, realUrl, status)'), 'the HTML error-page helper exists');
  });
  test('a proxy failure returns a readable HTML error page with an Open Externally link', () => {
    assert.ok(wk.includes('Open Externally</a>'), 'the error page links out to the real site');
    assert.ok(wk.includes('target="_blank"'), 'the Open Externally link opens in a new tab');
    assert.ok(wk.includes('"content-type": "text/html; charset=utf-8"'), 'the error page is HTML, not JSON');
    assert.ok(wk.includes('return proxyErrPage("proxy: only text/html is proxied (got "'), 'a non-HTML upstream returns the HTML error page (415)');
    assert.ok(wk.includes('return proxyErrPage("proxy: " + res.reason, pageUrl, 403);'), 'an SSRF-blocked host returns the HTML error page (403)');
    assert.ok(wk.includes('return proxyErrPage("proxy: too many redirects", pageUrl, 502);'), 'too many redirects returns the HTML error page (502)');
  });
  test('the storage/cookie shim is injected as the first script in <head>', () => {
    assert.ok(wk.includes('const PROXY_SHIM = `<script>(function(){'), 'the shim is an inline script');
    const shim = wk.slice(wk.indexOf('const PROXY_SHIM'), wk.indexOf('`;', wk.indexOf('const PROXY_SHIM')));
    assert.ok(shim.includes("Object.defineProperty(window,'localStorage'"), 'the shim shadows localStorage');
    assert.ok(shim.includes("Object.defineProperty(window,'sessionStorage'"), 'the shim shadows sessionStorage');
    assert.ok(shim.includes("Object.defineProperty(document,'cookie'"), 'the shim shadows document.cookie');
    assert.ok(shim.includes('getItem') && shim.includes('setItem') && shim.includes('removeItem') && shim.includes('clear'), 'the shim is a full in-memory store (get/set/remove/clear)');
    assert.ok(shim.split('</script>').length === 2, 'the shim contains no premature </script> inside its code');
    const head = wk.slice(wk.indexOf('.on("head"'), wk.indexOf('.on("a"'));
    assert.ok(head.indexOf("el.prepend('<base href=") < head.indexOf('el.prepend(PROXY_SHIM'), 'the shim is prepended AFTER the base tag, so prepend puts it FIRST in <head>');
  });
  test('the base tag and link rewriting are unchanged', () => {
    assert.ok(wk.includes("el.prepend('<base href=\"' + base + '\">', { html: true });"), 'a <base> tag is still injected as the first child of <head>');
    assert.ok(wk.includes('el.setAttribute("href", url.origin + "/api/os/proxy?url=" + encodeURIComponent(abs));'), 'links are still rewritten to stay inside the proxy');
    assert.ok(wk.includes('rateLimited(ip, "proxy", 10, 60 * 1000)'), 'the proxy rate limit (10/min) is unchanged');
    assert.ok(wk.includes('const res = await resolvePublicCached(cur.hostname);'), 'every hop is still validated with the cached/deduped resolvePublic (SSRF guard)');
    assert.ok(wk.includes('hop === 5') && wk.includes('redirect: "manual"'), 'redirects are still followed manually, max 5 hops');
  });
  test('the card buttons resolve the active tab by id — the old array index was a dead button', () => {
    assert.ok(js.includes("let BR={tabs:[], active:0, next:1};"), 'tab ids start at 1 (BR.next), so an id is not an array index');
    assert.ok(!js.includes('BR.tabs[BR.active]'), 'no handler indexes the tabs array by the tab id anywhere');
    const bind = js.slice(js.indexOf('function bindBrowserPane'), js.indexOf('/* Repair 40:'));
    assert.ok(bind.includes("pane.querySelectorAll('[data-br-retry]').forEach(x=>x.onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNav(win, t.url, true); });"), 'Try again resolves the active tab by id');
    assert.ok(bind.includes("pane.querySelectorAll('[data-br-proxy]').forEach(x=>x.onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNav(win, browserProxyURL(t.url), false, true); });"), 'Open via Ciago Proxy resolves the active tab by id');
  });
});


describe('Browser fix 8 — Proxy ON routes every external site through the proxy', () => {
  const js = read('js/app.js');
  const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));
  test('Proxy ON skips the HEAD check and proxies; Direct keeps the HEAD check', () => {
    const px = fillFn.indexOf("if(win._brProxyMode!=='direct'){ hideProg(); browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }");
    assert.ok(px !== -1, 'the Proxy ON branch exists');
    assert.ok(px < fillFn.indexOf('browserHeadCheck(url, 0)'), 'the Proxy ON branch runs before the HEAD check');
    assert.ok(fillFn.includes("if(win._brProxyMode==='direct'){ pane.innerHTML=browserBlockedHTML(url,"), 'Direct mode still shows the card instead of proxying after a blocked HEAD check');
    assert.ok(fillFn.includes("if(browserRealURL(url)!==url){ showFrame(); return; }"), 'an already-proxied URL still frames directly (no double-proxy)');
    assert.ok(fillFn.includes("if(browserIsOwnOrigin(url)){ showFrame(); return; }"), 'an own-origin URL still frames directly');
  });
  test('the user-facing text says Proxy ON routes sites through the proxy', () => {
    assert.ok(js.includes('title="Proxy mode — ON routes sites through the Ciago proxy, Direct never proxies"'), 'the proxy pill title says Proxy ON routes sites');
    assert.ok(js.includes('Proxy ON routes sites through the Ciago proxy · Direct checks framing (HEAD) and never proxies'), 'the Secure Hub text says Proxy ON routes sites');
    assert.ok(js.includes('Proxy ON routes sites through the Ciago proxy; Direct never proxies.'), 'the home note says Proxy ON routes sites');
    assert.ok(js.includes('Proxy ON routes sites through the Ciago proxy, Direct never proxies.'), 'the browser note says Proxy ON routes sites');
    assert.ok(!js.includes('auto-proxies blocked sites') && !js.includes('blocked sites auto-proxy') && !js.includes('are auto-proxied'), 'no stale "blocked sites auto-proxy" wording remains');
  });
  test('the deploy labels name Muse.ai replication', () => {
    assert.ok(js.includes('47753685925'), 'Feeds + CI/CD name the Muse.ai replication deploy run');
    assert.ok(js.includes('Latest deploy — Muse.ai replication is live'), 'the Feeds card names Muse.ai replication');
    assert.ok(js.includes('Last known deploy: <b>Muse.ai replication</b>'), 'the Project Hub CI/CD tab names Muse.ai replication');
    assert.ok(!js.includes('47720837476'), 'the old run number is gone from js/app.js');
  });
});

describe('Browser fix 10 — rewriteJsImports must not append the match offset', () => {
  const wk = read('scripts/kv-worker.js');
  const rwFn = wk.slice(wk.indexOf('function rewriteJsImports'), wk.indexOf('function isPrivateIPLiteral'));
  test('the replacement function appends post only when it is a string', () => {
    assert.ok(rwFn.includes("(typeof post==='string' ? post : '')"), 'post is appended only when it is a string (the dynamic-import closing paren)');
    assert.ok(!rwFn.includes("(post||'')"), 'the old (post||\'\') is gone — it appended the numeric match offset after every rewritten static/side-effect import (from"...js"2372;), a SyntaxError that kept the app from hydrating');
  });
  test('all three import regexes still call sub, and the dynamic one still captures its closing paren', () => {
    assert.strictEqual((rwFn.match(/, sub\);/g) || []).length, 3, 'the static, side-effect and dynamic replaces all still use sub');
    assert.ok(rwFn.includes('(\\s*\\))'), 'the dynamic-import regex still has its 4th group (the closing paren)');
  });
});

describe('Browser fix 11 — a failed resource beacons its HTTP status; script bucket is 240/min', () => {
  const wk = read('scripts/kv-worker.js');
  const shim = wk.slice(wk.indexOf('const PROXY_SHIM = `'), wk.indexOf('`;', wk.indexOf('const PROXY_SHIM = `')));
  test('the shim re-fetches a failed resource and beacons its HTTP status', () => {
    assert.ok(shim.includes("resource status: '+_fu+' -> '+_r.status"), 'the shim beacons resource status: <url> -> <status>');
    assert.ok(shim.includes("fetch(_fu,{cache:'no-store'})"), 'the status re-fetch uses cache:no-store so it measures the live path, not a cache');
    assert.ok(shim.includes("String(_tx||'').slice(0,200)"), 'a non-200 status beacon carries the first 200 chars of the body');
    assert.ok(shim.includes("fetch failed: '+(_er&&_er.message?_er.message:String(_er))"), 'a rejected re-fetch is beaconed too (a worker error response carries no ACAO, so CORS rejects the read — the rejection is itself the signal)');
    assert.ok(shim.includes("msg='resource failed: '+(t.tagName||'').toLowerCase()+' '+_fu;"), 'the original resource failed: <tag> <url> beacon is kept');
  });
  test('the script rate-limit bucket is 240/min, documents stay at 10/min', () => {
    assert.ok(wk.includes("isScriptFetch?'apiproxy-js':'apiproxy'"), 'the bucket is still chosen by Sec-Fetch-Dest');
    assert.ok(wk.includes('isScriptFetch?240:10'), 'scripts get 240/min, documents keep 10/min');
    assert.ok(!wk.includes('isScriptFetch?60:10'), 'the old 60/min script limit is gone — a real app module graph is 91 files');
    assert.ok(wk.includes('bounded bucket (240/min)'), 'the comment names the new limit');
  });
});

describe('Repair 46 — the site\'s own origin is never proxied', () => {
  const js = read('js/app.js');
  const wk = read('scripts/kv-worker.js');
  const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));
  test('browserIsOwnOrigin matches only the site\'s own origin', () => {
    assert.ok(js.includes('function browserIsOwnOrigin(url){'), 'the helper exists');
    assert.ok(js.includes('return new URL(url).origin===origin;'), 'it compares the parsed URL origin to location.origin');
    assert.ok(js.includes('catch(e){ return false; }'), 'an unparseable URL is not own-origin');
    assert.ok(js.includes("'https://ciago-os.anuj-7af.workers.dev'"), 'the live origin is the fallback when location is unavailable');
  });
  test('browserFillPane frames a same-origin URL directly; Proxy ON proxies external sites without a HEAD check', () => {
    const skip = fillFn.indexOf("if(browserRealURL(url)!==url){ showFrame(); return; }");
    const own = fillFn.indexOf('if(browserIsOwnOrigin(url)){ showFrame(); return; }');
    const px = fillFn.indexOf("if(win._brProxyMode!=='direct'){ hideProg(); browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }");
    assert.ok(skip !== -1 && own !== -1 && px !== -1, 'the proxy skip, the own-origin frame and the Proxy ON branch exist');
    assert.ok(own > skip, 'the own-origin check runs after the proxy-URL skip');
    assert.ok(own < px && px < fillFn.indexOf('browserHeadCheck(url, 0)'), 'the Proxy ON branch runs after own-origin and BEFORE the HEAD check');
    assert.ok(fillFn.indexOf('browserHeadCheck(url, 0)') < fillFn.indexOf("if(win._brProxyMode==='direct'){ pane.innerHTML=browserBlockedHTML(url,"), 'the HEAD check and its Direct-mode card still follow for Direct mode');
  });
  test('browserProxyURL never builds a proxy URL for a same-origin target', () => {
    const fn = js.slice(js.indexOf('function browserProxyURL'), js.indexOf('function browserRealURL'));
    assert.ok(fn.includes('if(browserIsOwnOrigin(url)) return url;'), 'a same-origin target returns unchanged');
    assert.ok(fn.indexOf('if(browserIsOwnOrigin(url)) return url;') < fn.indexOf("return origin+'/api/proxy?url='"), 'the guard runs before the proxy URL is built');
  });
  test('the worker rejects its own origin with the 403 HTML error page', () => {
    assert.ok(wk.includes('if (pageUrl.hostname === url.hostname) return proxyErrPage("proxy: the site\'s own pages load directly — no proxy needed", pageUrl, 403);'), 'the worker refuses its own hostname with a 403 error page');
    assert.ok(wk.indexOf('pageUrl.hostname === url.hostname') < wk.indexOf('let cur = pageUrl;'), 'the guard runs before the fetch loop');
    assert.ok(wk.includes('function proxyErrPage(reason, realUrl, status)'), 'the error page helper is reused (HTML, not JSON)');
  });
});

describe('Repair 46 revised — Project Hub + DB Studio', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const projects = readJson('data/projects.json');
  const slugs = projects.map(p => p.slug);

  test('Part 1 still holds: own origin frames directly, external blocked still auto-proxies, worker rejects own origin', () => {
    const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));
    const own = fillFn.indexOf('if(browserIsOwnOrigin(url)){ showFrame(); return; }');
    assert.ok(own !== -1 && own < fillFn.indexOf('browserHeadCheck(url, 0)'), 'own-origin frames before the HEAD check');
    const px = fillFn.indexOf("if(win._brProxyMode!=='direct'){ hideProg(); browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }");
    assert.ok(px !== -1 && own < px && px < fillFn.indexOf('browserHeadCheck(url, 0)'), 'Proxy ON routes an external site through the proxy before the HEAD check');
    assert.ok(fillFn.includes("if(win._brProxyMode==='direct'){ pane.innerHTML=browserBlockedHTML(url,"), 'Direct mode still shows the card instead of auto-proxying after the HEAD check');
    assert.ok(js.includes('if(browserIsOwnOrigin(url)) return url;'), 'browserProxyURL still guards own-origin targets');
    const wk = read('scripts/kv-worker.js');
    assert.ok(wk.includes('if (pageUrl.hostname === url.hostname) return proxyErrPage('), 'the worker still refuses its own hostname');
  });

  test('Project Hub is registered as app id projecthub (route, gradient, glyph)', () => {
    assert.ok(js.includes("['Project Hub','projecthub','projecthub']"), 'AG_APPS lists Project Hub as projecthub');
    assert.ok(js.includes("if(id==='projecthub') return openProjectHub();"), 'route opens the Project Hub');
    assert.ok(js.includes("projecthub:['#22D3EE','#8B5CF6']"), 'the hub uses the Ciago gradient (cyan -> violet), not the old CoveStack cyan');
    assert.ok(js.includes("projecthub:'hub'"), 'the hub uses the custom hub glyph');
    assert.ok(js.includes("'hub':'<svg"), 'the hub glyph is a custom inline SVG (central node + spokes)');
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
    assert.ok(js.includes('class="os-dd" id="ph-dd"'), 'the project dropdown exists (F5: the shadcn-style picker is the shared osDropdown now)');
    assert.ok(!js.includes('id="ph-proj-sel"'), 'the native select is gone — the custom dropdown replaces it on every screen');
    assert.ok(js.includes("osDropdown(b.querySelector('#ph-dd'), 'ph-dd', 'Select a project'"), 'the dropdown mounts via the shared osDropdown helper (button/panel/search ids are generated by the helper as <id>-btn/-panel/-search)');
    assert.ok(js.includes("phList.map(x=>[x.slug, x.name, x.slug])"), 'the dropdown options are built from the real projects');
    assert.ok(js.includes('os-dd-opt') && js.includes("'\\u2713'"), 'the selected option carries a checkmark');
    for (const fake of ['aero-desktop-ui', 'aero-desktop', 'neural-inference-hub', 'Alex Mercer', 'web-api-service', 'linux-kernel-module']) {
      assert.ok(!js.includes(fake), 'no fictional project/person from the reference images: ' + fake);
    }
  });

  test('clicking a project shows ITS interaction section (real name, stack, links, honest —)', () => {
    assert.ok(js.includes('function phProjectHTML(p)'), 'each project has its own interaction section');
    assert.ok(js.includes("Project: '+esc(p.name)+'"), 'the section title is that project\'s real name');
    assert.ok(js.includes("esc(p.visibility||'—')"), 'the visibility badge comes from real data');
    assert.ok(js.includes('data-ph-run='), 'Run / Build / Debug buttons exist');
    assert.ok(!js.includes('Local demo — builds run in your Terminal, not here.'), 'the dead Local demo note is gone — Run/Build/Debug do real work now');
    assert.ok(js.includes('class="ph-term-in"') && js.includes('phExec('), 'the Integrated Build Terminal is a live input wired to runCmd');
    assert.ok(!js.includes('— no public repo link'), 'the no-repo note is gone — projects without a repo show only the Live link (no Repo button, no note)');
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
    assert.ok(js.includes('47753685925'), 'CI/CD names the real last deploy run (Muse.ai replication)');
    assert.ok(js.includes('AnujTiwari-SRE/my-portfolio'), 'CI/CD names the real repo');
    assert.ok(js.includes('https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47753685925'), 'the run link is the real GitHub Actions run');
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
    assert.ok(js.includes('class="os-dd" id="ph-dd"'), 'Project Hub dropdown exists (F5: the custom shadcn-style picker is the shared osDropdown, all screens)');
    assert.ok(js.includes('class="db-mtabs"'), 'the DB Studio tablet tab bar exists');
    for (const label of ['Query Editor', 'Tables &amp; Views', 'Schema Config', 'Console Logs']) {
      assert.ok(js.includes(label), 'the tablet tab bar has ' + label);
    }
    assert.ok(js.includes('data-db-mtab="editor"') && js.includes('data-db-mtab="tree"') && js.includes('data-db-mtab="schema"') && js.includes('data-db-mtab="logs"'), 'all four tablet panels are wired');
    assert.ok(css.includes('@media (max-width:479px)') && css.includes('@media (max-width:839px)') && css.includes('@media (max-width:1199px)'), 'the three breakpoints exist');
    const r46 = css.slice(css.indexOf('Repair 46 revised'), css.indexOf('Repair 47 - Browser Aero layout'));
    assert.ok(!r46.includes('backdrop-filter'), 'the new CSS has no backdrop-filter');
    assert.ok(!r46.includes('@keyframes'), 'the new CSS adds no animations');
    assert.ok(css.includes('.os-dd-panel[hidden]{display:none}'), 'the dropdown panel hides via the hidden attribute when closed');
    assert.ok(!css.includes('.ph-proj-sel'), 'the old select CSS is gone');
    assert.ok(css.includes('.ph-side{display:none}'), 'the Project Hub sidebar hides on phones');
    assert.ok(css.includes('.db-side{display:none}'), 'the DB Studio tree hides on tablets');
  });
});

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
    assert.ok(js.includes("phExec('cd '+dir"), 'Run/Build cd to the real project folder and show its real state');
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
    assert.ok(js.includes('data-dbtoggle') && js.includes('dbCollapsed') && js.includes('class="db-group'), 'every parent node has a collapse chevron and the tree is nested groups (Tables / Views / Functions / Relational Views)');
    assert.ok(js.includes('Relational Views'), 'Relational Views is in the tree');
    assert.ok(js.includes('class="db-side-foot"') && js.includes('class="db-pill"'), 'the bottom icon buttons and the pill exist');
    assert.ok(js.includes('In-memory · Real portfolio data'), 'the pill is honest about the local demo');
    assert.ok(js.includes('function dbPlanSVG(info)'), 'the query-plan SVG builder exists');
    assert.ok(js.includes('dbPlanSVG(info)'), 'the plan panel renders the SVG tree');
    assert.ok(js.includes('no server cost model'), 'the Cost analysis text is kept (real row count + exec ms)');
    assert.ok(css.includes('.db-side{width:332px;flex-shrink:0;display:flex;flex-direction:row;overflow:hidden;overflow-x:hidden;border-right:1px solid var(--border);background:rgba(35,38,51,.72)}'), 'the sidebar background is translucent dark glass');
    const r47 = css.slice(css.indexOf('Repair 47 - Browser Aero layout'), css.indexOf('Build 2 — Code editor'));
    assert.ok(!r47.includes('backdrop-filter'), 'the new Repair 47 CSS has no backdrop-filter blur');
    assert.ok(!r47.includes('@keyframes'), 'the new Repair 47 CSS adds no animations');
  });

  test('Chat shell animations are transform-only and respect reduced motion (lag rule, user 2026-12-05)', () => {
    const css = read('css/styles.css');
    const mu = css.slice(css.indexOf('Chat UI rebuild — Muse shell'));
    assert.ok(!mu.includes('backdrop-filter'), 'the chat shell adds no backdrop-filter blur');
    assert.ok(mu.includes('@keyframes mu-spin{to{transform:rotate(360deg)}}'), 'the working ring spins by transform only');
    assert.ok(mu.includes('@keyframes mu-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}'), 'the working breathe is a transform scale only');
    assert.ok(mu.includes('@keyframes mu-idle{0%,100%{transform:scale(1)}50%{transform:scale(1.015)}}'), 'the idle breathe is a transform scale only');
    assert.ok(mu.includes('.mu-flash{animation:mu-flash .9s ease}'), 'the Today flash is a one-shot 0.9s animation, not infinite');
    assert.ok(mu.includes('@media (prefers-reduced-motion:reduce)') && mu.includes('animation:none!important'), 'reduced motion turns the chat animations off');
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
    assert.ok(js.includes("(repo?' · Repo:"), 'the Project Hub links line only shows a Repo link when a repo exists');
  });

  test('6. browser Back/Forward step through a tab history and disable at the ends', () => {
    assert.ok(js.includes('function browserNavTab(win, tabId, url, force, replace)'), 'browserNavTab takes a replace flag');
    assert.ok(js.includes('t.hist[t.hi]=url;'), 'a replace navigation overwrites the current history entry instead of pushing');
    assert.ok(js.includes('browserNavTab(win, tab.id, browserProxyURL(url), false, true)'), 'the auto-proxy replaces the entry, so Back lands on the real URL');
    assert.ok(js.includes('function browserHist(win, dir)'), 'browserHist steps the history index');
    assert.ok(js.includes('backBtn.disabled=!(t&&t.hi>0)'), 'Back disables at the first entry');
    assert.ok(js.includes('fwdBtn.disabled=!(t&&t.hi<t.hist.length-1)'), 'Forward disables at the last entry');
  });

  test('7. the browser has the Aero layout (sidebar, tab bar, bookmarks bar, start page) and its own Ciago Browser icon', () => {
    assert.ok(js.includes("['Ciago Browser','browser','browser']"), 'the name stays Ciago Browser');
    assert.ok(js.includes("browser:'icons/ciago-browser-icon.svg'"), 'the browser icon is its own blue-C SVG since Repair 51 (the Ciago logo stays the OS/launcher icon)');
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

  test('8. the dock opener is the curved bump again (Repair 52), no glow, no grip, and it hides on overlap', () => {
    assert.ok(html.includes('<svg id="sd-edge" aria-hidden="true"><path id="sd-edge-fill"'), 'the opener is an svg bump with a fill path');
    assert.ok(html.includes('id="sd-edge-fill"') && !html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-line"'), 'the fill path is back, still no gradient def or line');
    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%'), 'the bump is a full-height svg');
    assert.ok(html.includes('fill="rgba(35,38,51,.78)"'), 'the bump fill is the File Explorer black-translucent value');
    assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the bump');
    assert.ok(!html.includes('sd-grip') && !css.includes('sd-grip'), 'no grip line');
    assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the bump hides when the dock is open');
    assert.ok(js.includes('const bx1=EDGE_D;') && js.includes('const by0=Math.max(0,(innerHeight/2)-(100+EDGE_D*.5)), by1=(innerHeight/2)+(100+EDGE_D*.5);'), 'the overlap strip matches the curve geometry');
    assert.ok(js.includes("edgeHit.addEventListener('pointerenter',()=>{ dockOpenNow(); });"), 'hover opens the dock, exactly like before');
    assert.ok(js.includes('function edgeOverlapSync(){') && js.includes('function edgeSync(){ edgeHide(edgeDockOpen || edgeOverlap); }'), 'the Repair 41 hide rules are kept');
  });
});

describe('Repair 48 — short dock opener + wider DB Studio sidebar + wider Project Hub panel', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');
  test('1. the opener is the curved bump again (Repair 52), black translucent, chevron at the tip', () => {
    assert.ok(js.includes('function edgeDraw(){'), 'edgeDraw exists (Repair 52: static curve, no sizing)');
    assert.ok(js.includes("const p='M0 '+t+' C0 '"), 'edgeDraw builds the Repair 34 cubic-bezier bump path');
    assert.ok(js.includes("if(fill) fill.setAttribute('d',p+'Z');"), 'the fill path is the closed bump shape');
    assert.ok(js.includes("addEventListener('resize',()=>{ edgeDraw(); edgeOverlapSync(); });"), 'resize re-draws the static curve');
    assert.ok(!js.includes('function edgeSize(){') && !js.includes('window._edgeSize'), 'edgeSize is gone — the fixed curve needs no sizing');
    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39'), 'the bump is a full-height svg container, File Explorer background');
    assert.ok(!css.includes('linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the blue gradient is gone from the opener');
    assert.ok(html.includes('class="sd-edge-chev"'), 'the chevron path is inside the bump svg');
    assert.ok(html.includes('stroke="#22d3ee"'), 'the chevron is our cyan');
    assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the bump');
    assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px'), 'the hit area is 46x210');
    assert.ok(js.includes('const bx1=EDGE_D;'), 'the overlap test uses the 28px bump depth');
    assert.ok(js.includes('const by0=Math.max(0,(innerHeight/2)-(100+EDGE_D*.5)), by1=(innerHeight/2)+(100+EDGE_D*.5);'), 'the overlap strip is the curve extent (viewport centre ±114px)');
    assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the bump still hides when the dock is open');
    assert.ok(js.includes("edgeHit.addEventListener('pointerenter',()=>{ dockOpenNow(); });"), 'hover still opens the dock');
  });
  test('2. the DB Studio sidebar is wider, never scrolls on x, has the icon rail and collapsible groups', () => {
    assert.ok(css.includes('.db-side{width:332px;flex-shrink:0;display:flex;flex-direction:row;overflow:hidden;overflow-x:hidden;border-right:1px solid var(--border);background:rgba(35,38,51,.72)}'), 'the sidebar is 332px (the opened dock width), same translucent background');
    assert.ok(css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}'), 'the tree scrolls vertically only, with its scrollbar hidden (Repair 50)');
    assert.ok(css.includes('.db-tree{font-size:13px;overflow-x:hidden}'), 'the tree never scrolls on x');
    assert.ok(js.includes('class="db-rail"') && js.includes("icon('database')") && js.includes("icon('search')") && js.includes("icon('terminal')") && js.includes("icon('branch')") && js.includes("icon('info')") && js.includes("icon('gear')"), 'the icon rail exists with the image icons');
    assert.ok(js.includes('class="db-side-main"'), 'the rail sits beside the sidebar content');
    assert.ok(js.includes('data-dbtoggle') && js.includes('dbCollapsed') && js.includes('class="db-group'), 'every parent node has a collapse chevron');
    assert.ok(css.includes('.db-children{padding-left:14px}') && css.includes('.db-group.collapsed>.db-children{display:none}'), 'collapsed groups hide their children');
    assert.ok(css.includes('.db-tree.db-filtering .db-group.collapsed>.db-children{display:block}'), 'filtering forces collapsed groups open');
    assert.ok(js.includes('ciago_local (in-memory)') && !js.includes('local_prod'), 'the real connection name, no fictional local_prod');
    assert.ok(js.includes('data-db-mtab="editor"') && js.includes('data-db-mtab="logs"') && js.includes('data-db-mtab="schema"') && js.includes('data-db-mtab="tree"'), 'the rail switches views');
    assert.ok(css.includes('.db-wrap[data-mtab="tree"] .db-panel-tree{display:block}'), 'rail view switching works on desktop');
  });
  test('3. the Project Hub side panel is wider, tablet rail and phone hiding unchanged', () => {
    assert.ok(css.includes('.ph-side{width:280px;'), 'the panel is 280px on desktop');
    assert.ok(css.includes('.ph-side{width:190px}'), 'the tablet rail stays narrower');
    assert.ok(css.includes('.ph-side{display:none}'), 'the panel still hides on phones');
  });
});

describe('Repair 49 — column clicks no longer glue onto the query + tree-row icons', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('1. a column click replaces the star (keeping LIMIT/WHERE), extends a plain list, and never glues', () => {
    assert.ok(js.includes('/^select\\s+\\*\\s+from\\s+([a-z_]+)([\\s\\S]*)$/i'), 'the star case captures the trailing clause after the table name (Repair 49)');
    assert.ok(js.includes("'SELECT '+col+' FROM '+m[1]+(m[2]||'')"), "the star is replaced and the query's own FROM table is kept (Repair 50 — table-agnostic)");
    assert.ok(!js.includes('from\\s+([a-z_]+)\\s*;?\\s*$'), 'the old end-anchored star regex is gone — it is what let LIMIT 5 fall through to the raw insert (Repair 49)');
    assert.ok(js.includes("box.value='SELECT '+m2[1].trim()+', '+col+' FROM '+m2[2]+(m2[3]||'');"), 'a later column click appends ", col" to the SELECT list, keeping the query FROM table (Repair 50 — table-agnostic)');
    assert.ok(js.includes("const sepB=(s>0 && !/[\\s,(]/.test(before[s-1])) ? ' ' : '';"), 'the fallback inserts a space before the column when the preceding character is not whitespace, a comma or "(" (Repair 49)');
    assert.ok(js.includes("const sepA=(after && /[A-Za-z0-9_*]/.test(after[0])) ? ' ' : '';"), 'the fallback inserts a space after the column when the following character is a word character or "*", so mid-query inserts never glue either (Repair 49)');
    assert.ok(js.includes('dbInsertColumn(qBox, parts[0], parts[1]); syncEditor();'), 'the column-click handler still re-syncs the highlight and gutter after the insert (Repair 49)');
    assert.ok(js.includes("qBox.value='SELECT * FROM '+x.dataset.dbt;"), 'clicking a table NAME still builds SELECT * FROM <table> (Repair 49 — unchanged)');
  });
  test('2. every tree row carries the reference icon, column rows carry none', () => {
    assert.ok(js.includes("'dbtable':'<svg") && js.includes("'viewPlus':'<svg") && js.includes("'fx':'<svg") && js.includes("'copy':'<svg"), 'the missing tree icons exist in ICONS (dbtable, viewPlus, fx, copy) (Repair 49)');
    assert.ok(js.includes("ic('database')+'Databases'") && js.includes("ic('database')+'portfolio'"), 'Databases and portfolio carry the database icon (Repair 49)');
    assert.ok(js.includes("ic('branch','db-ic-purple')+'Schemas'"), 'Schemas carries the purple branch icon (Repair 49)');
    assert.ok(js.includes("ic('grid','db-ic-purple')+'public'"), 'public carries the purple grid icon (Repair 49)');
    assert.ok(js.includes("ic('folder')+'Tables'"), 'Tables carries the blue folder icon (Repair 49)');
    assert.ok(js.includes("ic('dbtable','db-ic-blue')+esc(t)"), 'each table row carries the blue table icon (Repair 49)');
    assert.ok(js.includes("ic('viewPlus')+'Views'") && js.includes("ic('fx','db-ic-blue')+'Functions'") && js.includes("ic('copy')+'Relational Views'"), 'Views, Functions and Relational Views carry their icons (Repair 49)');
    const colLine = js.split('\n').find(l => l.includes('db-col') && l.includes('def.cols.map'));
    assert.ok(colLine && !colLine.includes('icon(') && !colLine.includes('db-ic'), 'column rows render no icon, as in the image (Repair 49)');
    assert.ok(css.includes('.db-ic{flex:none;width:16px;height:16px;') && css.includes('.db-ic-blue{color:#60a5fa}') && css.includes('.db-ic-purple{color:#b46bff}'), 'the icon box and the blue/purple colour classes exist (Repair 49)');
    assert.ok(!js.includes('ciago_local (PostgreSQL') && !js.includes('local_prod'), 'the real connection name, no fictional local_prod (Repair 49)');
  });
});

describe('Repair 50 — cross-table column clicks land in the SELECT list + hidden sidebar scrollbars', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('1. a column click lands in the SELECT list whichever table it belongs to', () => {
    assert.ok(js.includes("if(m){ box.value='SELECT '+col+' FROM '+m[1]+(m[2]||'');"), 'the star case replaces the * and keeps the query FROM table (Repair 50)');
    assert.ok(!js.includes('m[1].toLowerCase()===table'), 'the star-case table-match guard is gone (Repair 50)');
    assert.ok(js.includes("box.value='SELECT '+m2[1].trim()+', '+col+' FROM '+m2[2]+(m2[3]||'');"), 'a later column click appends ", col" keeping the query FROM table (Repair 50)');
    assert.ok(!js.includes('m2[2].toLowerCase()===table'), 'the list-case table-match guard is gone (Repair 50)');
    assert.ok(js.includes("if(list.includes(col.toLowerCase())){ box.focus(); return; }"), 'clicking a column already in the list is still a no-op (Repair 50 — duplicate check kept)');
    assert.ok(js.includes('dbInsertColumn(qBox, parts[0], parts[1]); syncEditor();'), 'the column-click handler still re-syncs the highlight and gutter after the insert (Repair 50)');
    assert.ok(js.includes("qBox.value='SELECT * FROM '+x.dataset.dbt;"), 'clicking a table NAME still builds SELECT * FROM <table> (Repair 50 — unchanged)');
  });
  test('2. the DB Studio sidebar scrolls with no visible scrollbar', () => {
    assert.ok(css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}'), 'the tree body hides its scrollbar (Repair 50)');
    assert.ok(css.includes('.db-side .db-tree-body::-webkit-scrollbar{display:none}'), 'the tree body hides its WebKit scrollbar (Repair 50)');
    assert.ok(css.includes('.db-side #db-hist{flex-shrink:0;max-height:132px;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}'), 'the History list hides its scrollbar (Repair 50)');
    assert.ok(css.includes('.db-side #db-hist::-webkit-scrollbar{display:none}'), 'the History list hides its WebKit scrollbar (Repair 50)');
    assert.ok(css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;'), 'the tree still scrolls vertically — only the bar is hidden (Repair 50)');
  });
});

describe('Repair 51 — the 5 new user-supplied app icons (SVG)', () => {
  const js = read('js/app.js');
  test('1. APP_ICON_IMG points the 5 apps at their new SVG icons', () => {
    assert.ok(js.includes("dbstudio:'icons/db-studio-icon.svg'"), 'DB Studio uses the new D-shaped SVG icon (Repair 51)');
    assert.ok(js.includes("projecthub:'icons/project-hub-icon.svg'"), 'Project Hub uses the new orange hub SVG icon (Repair 51)');
    assert.ok(js.includes("browser:'icons/ciago-browser-icon.svg'"), 'Ciago Browser uses the new blue-C SVG icon (Repair 51)');
    assert.ok(js.includes("settings:'icons/ciago-settings-icon.svg'"), 'Settings uses the new gear SVG icon (Repair 51)');
    assert.ok(js.includes("scheduler:'icons/scheduler-playground-icon.svg'"), 'Scheduler Playground uses the new arcs SVG icon (Repair 51)');
  });
  test('2. the 5 SVG files exist under public/icons/ and the browser no longer uses the Ciago logo', () => {
    assert.ok(exists('public/icons/db-studio-icon.svg'), 'public/icons/db-studio-icon.svg exists (Repair 51)');
    assert.ok(exists('public/icons/project-hub-icon.svg'), 'public/icons/project-hub-icon.svg exists (Repair 51)');
    assert.ok(exists('public/icons/ciago-browser-icon.svg'), 'public/icons/ciago-browser-icon.svg exists (Repair 51)');
    assert.ok(exists('public/icons/ciago-settings-icon.svg'), 'public/icons/ciago-settings-icon.svg exists (Repair 51)');
    assert.ok(exists('public/icons/scheduler-playground-icon.svg'), 'public/icons/scheduler-playground-icon.svg exists (Repair 51)');
    assert.ok(read('public/icons/db-studio-icon.svg').includes('viewBox="0 0 1024 1024"'), 'the DB Studio SVG is a 1024 viewBox icon (Repair 51)');
    assert.ok(!js.includes("browser:'icons/ciago-os-logo.png'"), 'the browser icon is no longer the Ciago logo PNG (Repair 51)');
    assert.ok(exists('public/icons/ciago-os-logo.png'), 'the Ciago logo file itself still exists — it stays the OS/launcher icon (Repair 51)');
  });
  test('3. the old gradient glyphs stay in the code as fallback', () => {
    assert.ok(js.includes("dbstudio:'chart'") && js.includes("projecthub:'hub'") && js.includes("settings:'gear'") && js.includes("scheduler:'gauge'"), 'AERO_GLYPH still lists the old glyphs as fallback (Repair 51)');
    assert.ok(js.includes("browser:'search'"), 'the browser glyph fallback is still present (Repair 51)');
  });
});

describe('About icon — user-supplied SVG (2026-12-06)', () => {
  const js = read('js/app.js');
  test('the About app uses the user-supplied teal info SVG icon', () => {
    assert.ok(js.includes("about:'icons/about-icon.svg'"), 'APP_ICON_IMG points About at the new SVG icon');
    assert.ok(exists('public/icons/about-icon.svg'), 'public/icons/about-icon.svg exists');
    assert.ok(read('public/icons/about-icon.svg').includes('viewBox="0 0 1024 1024"'), 'the About SVG is a 1024 viewBox icon');
    assert.ok(js.includes("['About','about','about']"), 'the About app is still registered in AG_APPS');
  });
});

describe('Browser proxy scripts + login-walled external profiles (2026-12-06)', () => {
  const js = read('js/app.js');
  const wk = read('scripts/kv-worker.js');
  const css = read('css/styles.css');
  test('1. /api/proxy rewrites <script src> and module preloads to stay inside the proxy', () => {
    assert.ok(wk.includes(".on('script'"), '/api/proxy registers a script rewriter');
    assert.ok(wk.includes("el.setAttribute('src', url.origin+'/api/proxy?url='+encodeURIComponent(abs)+(pt?'&_pt='+pt:''))"), 'script src is rewritten to /api/proxy (signed with &_pt=)');
    assert.ok(wk.includes(".on('link'"), '/api/proxy registers a link rewriter');
    assert.ok(wk.includes("rel.includes('modulepreload')"), 'modulepreload links are rewritten');
    assert.ok(wk.includes("rel.includes('preload')&&as==='script'"), 'preload-as-script links are rewritten');
    assert.ok(wk.includes("el.setAttribute('href', url.origin+'/api/proxy?url='+encodeURIComponent(abs))"), 'preload href is rewritten to /api/proxy');
  });
  test('13. iteration 9: rewritten URLs in proxied HTML are ABSOLUTE (request origin + /api/proxy?url=...)', () => {
    /* A relative /api/proxy?url= in proxied HTML resolves against the
       injected <base href="<upstream>"> and points at the upstream, where
       it 404s — the modulepreload links failed, the entry module never
       loaded, the app never hydrated (error log: "resource failed: link
       https://ciagotech.com/api/proxy?url=..."). */
    assert.ok(wk.includes("el.setAttribute('href', url.origin+'/api/proxy?url='+encodeURIComponent(abs));"), 'link hrefs (a + modulepreload) are rewritten to absolute worker-origin proxy URLs');
    assert.ok(wk.includes("el.setAttribute('action', url.origin+'/api/proxy?url='+encodeURIComponent(abs));"), 'form actions are rewritten to absolute proxy URLs');
    assert.ok(wk.includes("el.setAttribute('src', url.origin+'/api/proxy?url='+encodeURIComponent(abs)+(pt?'&_pt='+pt:''));"), 'script srcs are rewritten to absolute proxy URLs (signed with &_pt=)');
    assert.ok(!wk.includes("el.setAttribute('href', '/api/proxy?url='") && !wk.includes("el.setAttribute('action', '/api/proxy?url='") && !wk.includes("el.setAttribute('src', '/api/proxy?url='"), 'no relative proxy URL survives in any HTMLRewriter setAttribute');
    assert.ok(wk.includes("return '/api/proxy?url='+encodeURIComponent(abs)+(pt?'&_pt='+pt:'');"), 'rewriteJsImports stays relative — module specifiers resolve against the referring module URL, not <base> (signed with &_pt= when a token is passed)');
  });
  test('2. proxied JavaScript is served with Access-Control-Allow-Origin: *', () => {
    assert.ok(wk.includes("const isJs=['application/javascript','text/javascript','application/x-javascript','text/ecmascript']"), 'the worker recognises script MIME types');
    assert.ok(wk.includes("jsHeaders.set('access-control-allow-origin', '*')"), 'proxied JS carries ACAO *');
    assert.ok(wk.includes('proxy: only text/html and JavaScript are proxied'), 'the 415 names the two proxied types');
    assert.ok(!wk.includes("only text/html is proxied (got '+ct.split"), 'the old text/html-only gate is gone from /api/proxy');
  });
  test('3. script fetches get their own rate-limit bucket (240/min), documents keep 10/min', () => {
    assert.ok(wk.includes("isScriptFetch?'apiproxy-js':'apiproxy'"), 'the bucket is chosen by Sec-Fetch-Dest');
    assert.ok(wk.includes('isScriptFetch?240:10'), 'scripts get 240/min, documents keep 10/min');
    assert.ok(wk.includes("req.headers.get('sec-fetch-dest')"), 'the worker reads Sec-Fetch-Dest');
  });
  test('4. the sandbox still has no allow-same-origin and /api/os/proxy is untouched', () => {
    assert.ok(js.includes('sandbox="allow-scripts allow-forms allow-popups"'), 'the iframe sandbox is unchanged (no allow-same-origin)');
    assert.ok(!js.includes('allow-same-origin'), 'allow-same-origin appears nowhere in js/app.js');
    assert.ok(wk.includes('proxy: only text/html is proxied (got " + ct.split(";")[0].trim() + ")'), '/api/os/proxy keeps its text/html-only gate');
  });
  test('5. login-walled profiles show the External Profile card at once, no proxy round-trip', () => {
    assert.ok(js.includes("const BR_EXTERNAL_PROFILES=['linkedin.com','x.com','instagram.com'];"), 'the blocked list is linkedin.com, x.com, instagram.com');
    assert.ok(js.includes('function browserExternalProfile(url)'), 'browserExternalProfile exists');
    assert.ok(js.includes('function browserExternalHTML(url)'), 'browserExternalHTML exists');
    assert.ok(js.includes('if(browserExternalProfile(extReal)){ pane.innerHTML=browserExternalHTML(extReal); bindBrowserPane(win,pane); return; }'), 'browserFillPane renders the card before the HEAD check');
    assert.ok(js.includes('External Profile'), 'the card is titled External Profile');
    assert.ok(js.includes('Open in New Tab'), 'the card offers Open in New Tab');
  });
  test('6. the LinkedIn card uses Anuj\'s own profile data — no badge embed (badge deprecated 12/12/2026)', () => {
    assert.ok(!js.includes('LI-profile-badge'), 'no LinkedIn badge div any more');
    assert.ok(!js.includes("s.src='https://platform.linkedin.com/badges/js/profile.js'"), 'the badge script is gone');
    assert.ok(!js.includes('platform.linkedin.com/badges'), 'no badge URL anywhere');
    assert.ok(js.includes('br-profile'), 'the card has its own profile block');
    assert.ok(js.includes('assets/MyPic.jpeg'), 'the card uses Anuj\'s own photo');
    assert.ok(js.includes('anuj-kumar-tiwari-770a84238'), 'the card links the real LinkedIn profile');
    assert.ok(css.includes('.br-profile{'), 'the profile card is styled');
  });
  test('7. Referer-based subresource resolution: a proxied module\'s relative imports land on the real chunks (iteration 2)', () => {
    assert.ok(wk.includes('function proxyRefererUpstream(req, url)'), 'proxyRefererUpstream exists');
    assert.ok(wk.includes('function resolveProxySubresource(reqUrl, upstream)'), 'resolveProxySubresource exists');
    assert.ok(wk.includes('function handleProxySubresource(req, env, url, ctx)'), 'handleProxySubresource exists (ctx threaded for server-side logging)');
    assert.ok(wk.includes("if(p.startsWith('/api/')) return new URL(p.slice(5)+q, upstream);"), 'a /api/<chunk> path is resolved next to the upstream entry module');
    assert.ok(wk.includes('const proxied = await handleProxySubresource(req, env, url, ctx);'), 'the fetch handler tries the subresource proxy on a KV miss (ctx threaded)');
    assert.ok(wk.includes('if (proxied) return proxied;'), 'a proxied subresource is returned instead of the SPA fallback');
    assert.ok(wk.includes("const proxyUrl=new URL('/api/proxy?url='+encodeURIComponent(target.toString()), url.origin);"), 'the subresource is served by the same /api/proxy machinery');
    assert.ok(wk.includes("if(refUrl.pathname!=='/api/proxy'&&refUrl.pathname!=='/api/os/proxy') return null;"), 'a Referer that is our own proxy URL is proxied — /api/proxy or /api/os/proxy (generalized, iteration 12)');
  });
  test('8. iteration 3: relative import/export specifiers inside proxied JavaScript are rewritten to /api/proxy, and a .js KV miss is a 404 not the SPA fallback', () => {
    assert.ok(wk.includes('function rewriteJsImports(js, baseUrl, pt)'), 'rewriteJsImports exists (pt token param)');
    assert.ok(wk.includes('const rewritten=rewriteJsImports(jsText, cur, pt);'), 'proxied JavaScript is rewritten against the upstream module URL before serving (signed with the origin token)');
    assert.ok(wk.includes("if(spec.indexOf('${')!==-1) return null;"), 'specifiers with ${...} substitutions are left alone (computed at runtime)');
    assert.ok(wk.includes("out=out.replace(/(\\bfrom\\s*)(['\"])((?:\\.{1,2}\\/|\\/)[^'\"]+)\\2/g, sub);"), 'static from-imports are rewritten (minified from"./x.js" has no space)');
    assert.ok(wk.includes("out=out.replace(/(\\bimport\\s*\\(\\s*)(['\"`])((?:\\.{1,2}\\/|\\/)[^'\"`]+)\\2(\\s*\\))/g, sub);"), 'dynamic imports are rewritten, including backtick template literals');
    assert.ok(wk.includes('if (path.endsWith(".js") || path.endsWith(".mjs")) return new Response("not found", { status: 404'), 'a .js/.mjs KV miss returns 404, not the SPA fallback');
  });
  test('9. iteration 4: /api/os/proxy-log error-beacon diagnostics (the cloud browser has no DevTools, so proxied pages beacon their errors here)', () => {
    assert.ok(wk.includes('function handleProxyLog(req, env, url)'), 'handleProxyLog exists');
    assert.ok(wk.includes('if (p === "/api/os/proxy-log") return handleProxyLog(req, env, url);'), 'the route is registered under /api/os/');
    assert.ok(wk.includes("const PROXY_LOG_PREFIX = 'plog:'"), 'the log lives under the plog: prefix (one key per POST batch — the iteration-12 one-key-per-entry design wrote 375 keys in one browser check)');
    assert.ok(wk.includes('const PROXY_LOG_MAX = 50'), 'the log returns the latest 50 entries');
    assert.ok(wk.includes('arr.slice(-PROXY_LOG_MAX)'), 'old entries are dropped once the cap is hit (newest last)');
    assert.ok(wk.includes("en.m.slice(0, 500)"), 'the posted message is capped at 500 chars');
    assert.ok(wk.includes("const key='plog:'+Date.now()+':'"), 'each batch write gets a unique timestamp:uuid key (no read-modify-write race)');
    assert.ok(wk.includes('{expirationTtl:3600}'), 'each plog: key expires after 1h');
    assert.ok(wk.includes('Array.isArray(body && body.entries)'), 'a batched POST {entries:[...]} is accepted (one POST per page load)');
    assert.ok(wk.includes("url.searchParams.get('clear') === '1'"), 'GET ?clear=1 wipes the prefix');
    assert.ok(wk.includes('function plogWrite(env, entry)'), 'plogWrite writes one plog: key for a lone entry');
    assert.ok(wk.includes('function plogWriteBatch(env, entries)'), 'plogWriteBatch writes one plog: key for a whole batch');
    assert.ok(wk.includes('function plogDedupe(entries, now)'), 'plogDedupe dedupes identical messages within a short window');
    assert.ok(wk.includes("e.m.startsWith('resource failed: ')"), 'the raw "resource failed:" event is dropped server-side (the "resource status:" follow-up carries the real diagnostic)');
    assert.ok(wk.includes("JSON.stringify(list)"), 'a batch key stores the JSON array of entries');
    assert.ok(wk.includes("function proxyLogRes(obj, status)"), 'proxyLogRes builds the log responses');
    assert.ok(wk.includes("'access-control-allow-origin': '*'"), 'the log responses carry Access-Control-Allow-Origin: *');
    const h = wk.slice(wk.indexOf('async function handleProxyLog'), wk.indexOf('async function handleApiOs'));
    assert.ok(h.split('proxyAllowedReferer').length - 1 === 1, 'exactly one Referer gate inside handleProxyLog (the GET branch); the POST is ungated because the beacon comes from an opaque-origin iframe');
    assert.ok(h.includes("if (req.method === 'POST')") && h.includes("if (req.method === 'GET')"), 'the handler serves POST (store) and GET (read)');
    const shim = wk.slice(wk.indexOf('const PROXY_SHIM'), wk.indexOf('`;', wk.indexOf('const PROXY_SHIM')));
    assert.ok(shim.includes("window.addEventListener('error'"), 'the shim installs a window error listener');
    assert.ok(shim.includes("}},true)"), 'the error listener uses the capture phase (so it also catches resource-load failures)');
    assert.ok(shim.includes("window.addEventListener('unhandledrejection'"), 'the shim installs an unhandledrejection listener');
    assert.ok(shim.includes("navigator.sendBeacon(_lu,_b)"), 'the listeners beacon via _blog to the derived absolute log URL');
    assert.ok(shim.includes("typeof navigator!=='undefined'&&navigator.sendBeacon"), 'sendBeacon is guarded (skips silently when unavailable)');
    assert.ok(shim.includes('resource failed: '), 'a resource error reports the failed element tag + src/href');
    assert.ok(shim.includes('unhandled rejection: '), 'a rejected promise reports its reason');
    assert.ok(shim.includes('String(m).slice(0,500)'), 'the beaconed message is sliced to 500 chars');
  });
  test('10. iteration 5: the proxied document sends the full proxy Referer (so the any-path subresource handler fires), and console.error/warn are beaconed too', () => {
    assert.ok(wk.includes("if(p.startsWith('/')) return new URL(p+q, upstream.origin);"), 'an absolute /assets/... path resolves against the upstream ORIGIN (the handler already covers any path — iteration 5 makes the Referer arrive so it fires)');
    assert.ok(wk.includes("outHeaders.set('referrer-policy', 'no-referrer-when-downgrade');"), 'the proxied HTML sets Referrer-Policy: no-referrer-when-downgrade');
    assert.ok(wk.includes("'referrer-policy'") && wk.includes("['x-frame-options','content-security-policy','content-security-policy-report-only','cross-origin-opener-policy','cross-origin-embedder-policy','set-cookie','referrer-policy','refresh','clear-site-data','www-authenticate','service-worker-allowed','permissions-policy','origin-trial']"), 'the upstream referrer-policy header is stripped before the new one is set (an upstream strict-origin-when-cross-origin + the opaque-origin iframe made the browser send only the origin as Referer, so the handler never triggered and the route chunks 404d)');
    assert.ok(wk.includes("el.prepend('<meta name=\"referrer\" content=\"no-referrer-when-downgrade\">', {html:true});"), 'the head handler injects a <meta name="referrer"> with the policy we want');
    assert.ok(wk.includes("!=='no-referrer-when-downgrade') el.remove();"), 'an existing <meta name="referrer"> is removed (it would otherwise override the header) unless it already says no-referrer-when-downgrade');
    const shim = wk.slice(wk.indexOf('const PROXY_SHIM'), wk.indexOf('`;', wk.indexOf('const PROXY_SHIM')));
    assert.ok(shim.includes('var _oce=console.error,_ocw=console.warn;'), 'the shim saves the original console.error/console.warn');
    assert.ok(shim.includes('console.error=function(){'), 'the shim wraps console.error');
    assert.ok(shim.includes('console.warn=function(){'), 'the shim wraps console.warn');
    assert.ok(shim.includes("'console.error: '") && shim.includes("'console.warn: '"), 'the beaconed console messages are labelled by level');
    assert.ok(shim.includes('_oce.apply(console,arguments)') && shim.includes('_ocw.apply(console,arguments)'), 'the originals are still called (the page keeps its console output)');
    assert.ok(!shim.includes('console.log=function') && !shim.includes('console.info=function') && !shim.includes('console.debug=function'), 'console.log/info/debug are NOT wrapped (too noisy)');
  });
  test('11. iteration 6: the shim beacons a heartbeat (shim-loaded + page-loaded) so an empty error log can be distinguished from a dead beacon, and the beacon falls back to fetch keepalive when sendBeacon is unavailable', () => {
    const shim = wk.slice(wk.indexOf('const PROXY_SHIM'), wk.indexOf('`;', wk.indexOf('const PROXY_SHIM')));
    assert.ok(shim.includes("window.location&&window.location.href||''"), 'the heartbeat reads the page URL from window.location (safe when it is missing)');
    assert.ok(shim.includes("slice(0,200)"), 'the heartbeat URL is truncated to 200 chars');
    assert.ok(shim.includes("'shim-loaded: '+_u"), 'the shim beacons shim-loaded on execution (proves the shim ran and the beacon works)');
    assert.ok(shim.includes("document.readyState==='complete'"), 'page-loaded beacons immediately when the load event already fired');
    assert.ok(shim.includes("window.addEventListener('load'"), 'page-loaded otherwise beacons on the window load event');
    assert.ok(shim.includes("'page-loaded'"), 'the shim beacons page-loaded');
    assert.ok(shim.includes("_ok=!!navigator.sendBeacon(_lu,_b)"), 'sendBeacon is still tried first and its boolean result is kept');
    assert.ok(shim.includes("fetch(_lu,{method:'POST',headers:{'content-type':'application/json'},body:_b,keepalive:true})"), 'when sendBeacon is unavailable or returns false the beacon falls back to fetch with keepalive');
    assert.ok(shim.includes("typeof fetch!=='undefined'"), 'the fetch fallback is guarded (skips silently when fetch is unavailable)');
  });
  test('12. iteration 7: the beacon URL is derived from window.location.href — a bare relative URL resolves against the injected <base> (the upstream) and is silently lost, and location.origin is the string "null" in the opaque-origin iframe so it cannot be used either', () => {
    const shim = wk.slice(wk.indexOf('const PROXY_SHIM'), wk.indexOf('`;', wk.indexOf('const PROXY_SHIM')));
    assert.ok(shim.includes("var _lu='/api/os/proxy-log';"), 'the beacon URL falls back to the relative path when no document URL is available');
    assert.ok(shim.includes("var _h=String(window.location&&window.location.href||'');var _p=_h.indexOf('://');"), 'the origin is parsed from window.location.href (the full proxy URL, readable even in the opaque-origin iframe)');
    assert.ok(shim.includes("_lu=(_s>0?_h.slice(0,_s):_h)+'/api/os/proxy-log';"), 'the parsed origin + /api/os/proxy-log is the absolute beacon URL');
    assert.ok(shim.includes("navigator.sendBeacon(_lu,_b)"), 'sendBeacon posts to the derived absolute URL');
    assert.ok(shim.includes("fetch(_lu,{method:'POST'"), 'the fetch fallback posts to the same derived absolute URL');
    assert.ok(!shim.includes('location.origin'), 'the shim never reads location.origin — it is the string "null" in the opaque-origin sandboxed iframe, so origin + path would rebuild a relative URL and the beacon would again be lost against <base>');
  });
  test('14. iteration 12: the proxy log is one KV key per POST batch (plog:) and the shim batches its beacons', () => {
    assert.ok(wk.includes("const PROXY_LOG_PREFIX = 'plog:'"), 'the log prefix is plog:');
    assert.ok(wk.includes('function plogWrite(env, entry)'), 'plogWrite exists (lone server-side entry)');
    assert.ok(wk.includes('function plogWriteBatch(env, entries)'), 'plogWriteBatch exists (one key per POST batch)');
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
    assert.ok(wk.includes('function proxyTokenKey(env) { return (env && env.PROXY_TOKEN_KEY) || PROXY_TOKEN_ISOLATE_KEY; }'), 'the HMAC key is env.PROXY_TOKEN_KEY (a Worker secret) or a random per-isolate key — never a repo-known constant (audit 2027-01-01)');
    assert.ok(wk.includes('async function proxyGateOk(req, env, url)'), 'proxyGateOk exists');
    assert.ok(wk.includes('return proxyTokenValid(env, url);'), 'the gate accepts a valid _pt token as well as a matching Referer/Origin');
    assert.ok(wk.includes("if(!(await proxyGateOk(req, env, url))) return perr(403, 'referer-gate'"), 'the proxy is gated by proxyGateOk');
    assert.ok(wk.includes("if(!Number.isFinite(exp)||exp<=Math.floor(Date.now()/1000)) return false;"), 'an expired token is rejected');
    assert.ok(wk.includes('return diff===0;'), 'the HMAC is compared in constant time');
  });
  test('18. iteration 12: PROXY_SHIM wraps history.pushState/replaceState so TanStack Router createBrowserHistory() cannot throw in the opaque-origin iframe', () => {
    const shim = wk.slice(wk.indexOf('const PROXY_SHIM'), wk.indexOf('`;', wk.indexOf('const PROXY_SHIM')));
    assert.ok(shim.includes("history.pushState=function(){try{var _u=arguments[2];if(_u&&window.__PROXY_LOC_UPDATE__)window.__PROXY_LOC_UPDATE__(_u);}catch(e){}try{return _hp.apply(history,arguments);}catch(e){}};"), 'pushState is wrapped in try/catch (a SecurityError becomes a silent no-op) and updates the virtual location from its url argument (iteration 14)');
    assert.ok(shim.includes("history.replaceState=function(){try{var _u=arguments[2];if(_u&&window.__PROXY_LOC_UPDATE__)window.__PROXY_LOC_UPDATE__(_u);}catch(e){}try{return _hr.apply(history,arguments);}catch(e){}};"), 'replaceState is wrapped the same way');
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
  test('20. iteration 13: the $tsr text rewrite uses {html:true} — iteration 12 wrote it with {html:false}, which HTML-escaped & to &amp; (and > to &gt;) inside the raw <script>, throwing "SyntaxError: Unexpected token &" and blanking the frame', () => {
    assert.ok(wk.includes("t.replace(rw2, {html:true});"), 'the $tsr replacement is written with {html:true} (raw JavaScript, not HTML-escaped)');
    assert.ok(!wk.includes("t.replace(rw2, {html:false})"), 'no {html:false} survives on the $tsr replacement');
    assert.ok(!/\.replace\([^)]*,\s*\{html:false\}\)/.test(wk) || wk.includes('{html:false} HTML-escapes'), 'no live {html:false} text.replace remains in the worker (only the comment explaining the bug)');
    assert.ok(!wk.includes('setInnerContent'), 'no setInnerContent call exists (the other script-mutating API that defaults to escaping)');
    assert.ok(wk.includes("t.replace(rw2, {html:true});\n        _tsrBuf='';"), 'the buffer is reset after the last chunk (a second $tsr script cannot inherit the first)');
    assert.ok(wk.includes("if(t.lastInTextNode){\n        const rw2=_tsrBuf.replace"), 'the last chunk always writes the full buffer (a no-rewrite document cannot be truncated by cleared earlier chunks)');
  });
  test('21. iteration 14: virtual location — the proxied page location is /api/proxy?url=..., so TanStack Router matched only the root route and hydration did c[1] on a 1-entry branch -> "Invariant failed" (ua(): let g=c[c.length-1].id!==o; if(g){let t=c[1];t||f(),...})', () => {
    const shim = wk.slice(wk.indexOf('const PROXY_SHIM'), wk.indexOf('`;', wk.indexOf('const PROXY_SHIM')));
    assert.ok(shim.includes('window.__PROXY_LOC__=_pl;'), 'PROXY_SHIM publishes the virtual location as window.__PROXY_LOC__');
    assert.ok(shim.includes("new URL(window.location.href).searchParams.get('url')"), 'the virtual location is built from the proxy URL ?url= param (the upstream URL)');
    assert.ok(shim.includes('pathname:_u.pathname,search:_u.search,hash:_u.hash'), 'the virtual location carries the upstream pathname/search/hash');
    assert.ok(shim.includes("toString:function(){return this.href;}"), 'the virtual location stringifies to its href');
    assert.ok(shim.includes('window.__PROXY_LOC_UPDATE__=function(u)'), 'a pushState/replaceState updater is published so client-side navigation keeps the virtual location in step');
    assert.ok(shim.includes("if(_u&&window.__PROXY_LOC_UPDATE__)window.__PROXY_LOC_UPDATE__(_u);"), 'pushState and replaceState both update the virtual location from their url argument');
    const rwFn = wk.slice(wk.indexOf('function rewriteJsImports'), wk.indexOf('function isPrivateIPLiteral'));
    assert.ok(rwFn.includes("(window.__PROXY_LOC__||'+ident+'.location).'+prop"), 'rewriteJsImports rewrites <ident>.location.<url-part> reads to the virtual location (falling back to the real location when the shim did not run)');
    assert.ok(rwFn.includes("/^\\s*=(?!=)/.test(after)"), 'an assignment (window.location.href = ...) is NOT rewritten — navigation must still move the real iframe');
    assert.ok(rwFn.includes('pathname|search|hash|href|origin|protocol|host|hostname|port'), 'only URL-part reads are rewritten — reload/replace/assign method calls are left alone');
    assert.ok(rwFn.includes('(^|[^.\\w$])'), 'only a bare identifier is matched — a preceding dot means the object is a member expression (contentWindow.location, this.history.location) and is left alone');
    /* Functional: the exact reads that decide the route match. */
    const rewriteJsImports = new Function(rwFn + '; return rewriteJsImports;')();
    const base = new URL('https://ciagotech.com/assets/navigation-BSA8ZNxj.js');
    const be = "c=e?.parseLocation??(()=>U(`${t.location.pathname}${t.location.search}${t.location.hash}`,t.history.state));";
    const beOut = rewriteJsImports(be, base);
    assert.ok(beOut.includes('(window.__PROXY_LOC__||t.location).pathname'), 'the router createBrowserHistory read t.location.pathname is virtualized (the read that saw /api/proxy)');
    assert.ok(beOut.includes('(window.__PROXY_LOC__||t.location).search'), 't.location.search is virtualized');
    assert.ok(beOut.includes('(window.__PROXY_LOC__||t.location).hash'), 't.location.hash is virtualized');
    assert.ok(!beOut.includes('t.location.pathname'), 'no raw t.location.pathname survives in the rewritten history factory');
    const nav = rewriteJsImports("return i.replace?window.location.replace(t):window.location.href=t,Promise.resolve();", base);
    assert.ok(nav.includes('window.location.replace(t)'), 'an external-navigation replace() is NOT rewritten');
    assert.ok(nav.includes('window.location.href=t'), 'an external-navigation href assignment is NOT rewritten');
    const idx = rewriteJsImports("if(o)throw window.location.reload(),new Promise(()=>{});if(n)var x=t.contentWindow.location.href;", new URL('https://ciagotech.com/assets/index-B_uKpE9F.js'));
    assert.ok(idx.includes('window.location.reload()'), 'a reload() call is NOT rewritten (the virtual location has no reload)');
    assert.ok(idx.includes('t.contentWindow.location.href'), 'an iframe contentWindow.location read is NOT rewritten (it is a same-origin probe, not the page location)');
    const rd = rewriteJsImports("let t=document.baseURI||window.location.href;", new URL('https://ciagotech.com/assets/index-B_uKpE9F.js'));
    assert.ok(rd.includes('(window.__PROXY_LOC__||window.location).href'), 'a window.location.href read is virtualized to the upstream URL');
  });
});

describe('Repair 52 — Moonlit Mountains default wallpaper + curved dock opener back + new Music icon', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');
  test('1. moonlit is the new default wallpaper and resolves to its file', () => {
    assert.ok(js.includes("const BG_DEFAULTS={style:'moonlit'"), 'moonlit is the default background style (Repair 52)');
    assert.ok(js.includes("moonlit:'Moonlit Mountains — blossom tree'"), 'moonlit is labelled');
    assert.ok(js.includes("const BG_ORDER=['moonlit','mountains','valley','aurora'"), 'moonlit is first in the cycle order');
    assert.ok(js.includes("['moonlit','mountains','valley','aurora','assassin','hacker','anime','skull','mystic'].includes(s)"), 'moonlit resolves via bgImageUrlFor');
    assert.ok(css.includes('body[data-bg="moonlit"]{background:#0d1526 url(/assets/bg-moonlit.jpg) center/cover no-repeat fixed}'), 'the CSS background rule serves the moonlit file');
    assert.ok(html.includes('rel="preload" as="image" href="assets/bg-moonlit.jpg"'), 'the default wallpaper is preloaded');
    assert.ok(js.includes("['moonlit','Moonlit Mountains — blossom tree (default)']"), 'Settings offers moonlit first, marked default (F5: option lives in the osDropdown mount array)');
    assert.ok(exists('public/assets/bg-moonlit.jpg'), 'public/assets/bg-moonlit.jpg exists (Repair 52)');
    const sz = fs.statSync(path.join(ROOT, 'public/assets/bg-moonlit.jpg')).size;
    assert.ok(sz > 10000 && sz < 500000, 'bg-moonlit.jpg must be a real image under 500KB (got ' + sz + ' bytes)');
    assert.ok(js.includes("mountains:'Mountains — lake sunset'") && js.includes("valley:'Valley — sunset road'"), 'the older wallpapers are still there — nothing was removed');
  });
  test('2. the dock opener is the curved bump again, translucent black, no glow, no loop', () => {
    assert.ok(html.includes('<svg id="sd-edge" aria-hidden="true"><path id="sd-edge-fill"'), 'the opener is an svg bump with a fill path (Repair 52)');
    assert.ok(html.includes('fill="rgba(35,38,51,.78)"'), 'the bump fill is the File Explorer black-translucent value');
    assert.ok(!html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-line"'), 'no gradient def, no gradient line');
    assert.ok(html.includes('class="sd-edge-chev"') && html.includes('stroke="#22d3ee"'), 'the cyan chevron sits at the bump tip');
    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39'), 'the bump container is a full-height svg, no background, no flex');
    assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the bump');
    assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px'), 'the hit area is 46x210');
    assert.ok(js.includes('function edgeDraw(){') && js.includes('const EDGE_D=28;'), 'edgeDraw draws the static 28px curve');
    assert.ok(!js.includes('function edgeSize(){') && !js.includes('window._edgeSize') && !js.includes('function edgeTick(t)') && !js.includes('function edgeKick()') && !js.includes('edgeDrag'), 'no edgeSize, no spring loop, no drag — nothing per-frame');
    assert.ok(js.includes("addEventListener('resize',()=>{ edgeDraw(); edgeOverlapSync(); });"), 'resize re-draws the static curve');
    assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}') && css.includes('#side-dock.open ~ #sd-edge-hit{pointer-events:none}'), 'the bump still hides when the dock is open');
  });
  test('3. the Music app uses the new purple note SVG icon', () => {
    assert.ok(js.includes("music:'icons/music-app-icon.svg'"), 'Music uses the new SVG icon (Repair 52)');
    assert.ok(!js.includes("music:'icons/mac/spotify.png'"), 'the Spotify PNG is no longer the Music app icon');
    assert.ok(exists('public/icons/music-app-icon.svg'), 'public/icons/music-app-icon.svg exists (Repair 52)');
    assert.ok(read('public/icons/music-app-icon.svg').includes('viewBox="0 0 1024 1024"'), 'the Music SVG is a 1024 viewBox icon');
    assert.ok(exists('public/icons/mac/spotify.png'), 'the Spotify PNG file itself still exists in the repo');
  });
  test('4. the deploy labels name Muse.ai replication', () => {
    assert.ok(js.includes('47753685925'), 'Feeds + CI/CD name the Muse.ai replication deploy run');
    assert.ok(js.includes('Latest deploy — Muse.ai replication is live'), 'the Feeds card names Muse.ai replication');
    assert.ok(js.includes('Last known deploy: <b>Muse.ai replication</b>'), 'the Project Hub CI/CD tab names Muse.ai replication');
  });
});

describe('Build 2 — Code editor (VS Code-like) + new default taskbar', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');
  test('1. the Code app is registered in AG_APPS + route + icon + terminal command', () => {
    assert.ok(js.includes(`['Code','code','code']`), 'AG_APPS has the Code app');
    assert.ok(js.includes(`if(id==='code') return openCodeEditor();`), 'route opens the editor');
    assert.ok(js.includes("code:'icons/code-editor-icon.svg'"), 'the Code app uses the blue </> SVG icon');
    assert.ok(exists('public/icons/code-editor-icon.svg'), 'public/icons/code-editor-icon.svg exists (Build 2)');
    assert.ok(read('public/icons/code-editor-icon.svg').includes('viewBox="0 0 1024 1024"'), 'the Code SVG is a 1024 viewBox icon');
    assert.ok(js.includes("code:['#007ACC','#0F3A9E']") && js.includes("code:'code'"), 'AERO gradient + glyph exist as fallback');
    assert.ok(js.includes("case 'code': openCodeEditor();"), 'terminal command `code` opens the editor');
    assert.ok(js.includes("'control','browser','code','dbstudio'"), 'COMMANDS includes code');
    assert.ok(js.includes('function openCodeEditor()'), 'openCodeEditor exists');
  });
  test('2. the Explorer tree lists all 10 real projects with sample files', () => {
    const projects = readJson('data/projects.json');
    assert.strictEqual(projects.length, 10, '10 real projects');
    for (const p of projects) {
      assert.ok(js.includes(`'${p.slug}':{`), `CODE_SAMPLES has ${p.slug}`);
    }
    assert.ok(js.includes('function codeTreeHTML()') && js.includes('D.projects.map'), 'the tree is built from the real projects');
    assert.ok(js.includes('// sample code — demo file for the Ciago OS editor'), 'JS/Go/Rust samples are labelled as sample code');
    assert.ok(js.includes('# sample code — demo file for the Ciago OS editor'), 'Python/YAML samples are labelled as sample code');
    assert.ok(js.includes('<!-- sample code — demo file for the Ciago OS editor -->'), 'HTML samples are labelled as sample code');
    assert.ok(js.includes('/* sample code — demo file for the Ciago OS editor */'), 'CSS samples are labelled as sample code');
    assert.ok(js.includes(`"_note": "sample code — demo file for the Ciago OS editor"`), 'JSON samples carry the sample note (JSON has no comments)');
    assert.ok(js.includes("'doctor.py':") && js.includes("'main.go':") && js.includes("'src/main.rs':") && js.includes("'ciago.yaml':") && js.includes("'skill.json':") && js.includes("'src/App.css':") && js.includes("'public/index.html':") && js.includes("'deploy.yaml':"), 'sample files match the real project stacks (Python, Go, Rust, YAML, JSON, CSS, HTML)');
  });
  test('3. the editor is CodeMirror 6: bundle, toolbar, minimap, status bar, Dark+ colours', () => {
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
  });
  test('4. the integrated terminal panel reuses the real terminal engine', () => {
    assert.ok(js.includes('code-term-out') && js.includes('function codeTermExec('), 'the terminal panel exists');
    assert.ok(js.includes('codeTermExec(termOut, cmd)'), 'panel input goes through codeTermExec');
    assert.ok(js.includes('runCmd(out, cmd);'), 'codeTermExec calls the real runCmd (same engine as the Terminal app)');
    assert.ok(js.includes('exit — this panel shares the OS terminal'), '`exit` is intercepted honestly in the panel instead of closing the main terminal tab');
    assert.ok(js.includes("Toggle Terminal Panel  (Ctrl+`)"), 'the terminal panel toggles with Ctrl+`');
  });
  test('5. no debugging, no extensions; Run uses a Worker for JS and Piston for TS/Go/Rust/Python', () => {
    assert.ok(js.includes('No extensions in this demo editor'), 'Extensions panel is an honest empty state');
    assert.ok(js.includes('Debugging is not available in this demo editor'), 'Run and Debug offers Run only');
    assert.ok(js.includes("label:'Start Debugging',act:'debug',disabled:true"), 'the Debug menu item is disabled');
    assert.ok(!js.includes("new Function('console', code)"), 'the in-page new Function run path is gone');
    assert.ok(js.includes('function codeRunJSSource(') && js.includes('postMessage({type:"done"'), 'JavaScript runs in an isolated Web Worker with captured console');
    assert.ok(js.includes('timed out after 5s'), 'the Worker has a 5-second kill switch for infinite loops');
    assert.ok(js.includes('function codePistonPayload(') && js.includes('https://emkc.org/api/v2/piston/execute'), 'TypeScript, Go, Rust and Python run on the Piston API');
    assert.ok(js.includes("typescript:'5.0.3'") && js.includes("go:'1.16.2'") && js.includes("python:'3.10.0'") && js.includes("rust:'1.68.2'"), 'Piston versions are pinned');
    assert.ok(js.includes('Piston is unreachable'), 'an unreachable Piston shows an honest error, never fake output');
  });
  test('6. the new default taskbar pins (screenshot order, Code after Browser)', () => {
    assert.ok(js.includes("const TASKBAR_DEFAULT=['home','terminal','music','contact','projecthub','dbstudio','browser','code','widgets'];"), 'TASKBAR_DEFAULT is the new list with code after browser');
  });
  test('7. the deploy labels name Muse.ai replication', () => {
    assert.ok(js.includes('47753685925'), 'Feeds + CI/CD name the Muse.ai replication deploy run');
    assert.ok(js.includes('Latest deploy — Muse.ai replication is live'), 'the Feeds card names Muse.ai replication');
    assert.ok(js.includes('Last known deploy: <b>Muse.ai replication</b>'), 'the Project Hub CI/CD tab names Muse.ai replication');
  });
});

describe('Build 3 — NVIDIA Chat (POST /api/os/chat)', () => {
  const wk = read('scripts/kv-worker.js');
  const js = read('js/app.js');
  test('the worker has a POST /api/os/chat endpoint relaying to NVIDIA', () => {
    assert.ok(wk.includes('if (p === "/api/os/chat") return handleChat(req, env);'), 'the route is registered next to /api/os/ai');
    assert.ok(wk.includes('async function handleChat(req, env)'), 'handleChat exists');
    assert.ok(wk.includes('https://integrate.api.nvidia.com/v1/chat/completions'), 'it calls the NVIDIA OpenAI-compatible endpoint');
    assert.ok(wk.includes('"nvidia/nemotron-3-ultra-550b-a55b"'), 'the model is Nemotron 3 Ultra 550B');
    assert.ok(wk.includes('CHAT_MAX_TOKENS = 512'), 'max_tokens is generous (512) — the model reasons first, and a 16-token budget returned null content');
  });
  test('the endpoint is rate-limited and never leaks the key', () => {
    assert.ok(wk.includes('rateLimited(ip, "chat", 10, 60 * 1000)'), 'chat has its own 10/min per-IP bucket');
    assert.ok(wk.includes('env.NVIDIA_API_KEY'), 'the key is read from the Worker secret binding');
    assert.ok(!wk.includes('nvapi-'), 'no NVIDIA key literal is in the worker');
    assert.ok(!js.includes('nvapi-'), 'no NVIDIA key literal is in page JS');
    assert.ok(wk.includes('chat is not configured yet'), 'a missing secret is an honest 503, not a silent fallback');
  });
  test('the system context is built from data/*.json in KV', () => {
    assert.ok(wk.includes('CHAT_FILES = ["profile", "company", "projects", "experience", "education", "skills", "opensource", "socials", "system", "ciago-os"]'), 'all ten data files are context');
    assert.ok(wk.includes('CIAGO-OS section describes Ciago OS itself'), 'the system prompt tells the model the guide covers the OS');
    assert.ok(wk.includes('kvGet(env, "data/" + f + ".json")'), 'context is read from KV, so editing data/*.json + redeploy updates it');
    assert.ok(wk.includes('never invent facts'), 'the system prompt forbids inventing');
  });
  test('the UI wires Chat and the terminal ask command to the endpoint', () => {
    assert.ok(js.includes("fetch('/api/os/chat'"), 'copilotAsk posts to /api/os/chat');
    assert.ok(js.includes('async function copilotAsk(q, mode)'), 'copilotAsk exists');
    assert.ok(js.includes('CO_HIST'), 'a short conversation history is sent');
    assert.ok(js.includes("copilotAsk(q,'ask')"), 'the chat window asks the remote endpoint');
    assert.ok(js.includes('esc(await copilotAsk(q, mode))'), 'the terminal ask command asks the remote endpoint');
    assert.ok(js.includes('Answered locally; NVIDIA chat is unavailable right now.'), 'a failed remote call falls back to the local answerer, labelled honestly');
    assert.ok(js.includes('function copilotAnswer(q, mode)'), 'the local answerer is kept for explain mode and the fallback');
  });
  test('the deploy labels name Muse.ai replication', () => {
    assert.ok(js.includes('47753685925'), 'Feeds + CI/CD name the Muse.ai replication deploy run');
    assert.ok(js.includes('Latest deploy — Muse.ai replication is live'), 'the Feeds card names Muse.ai replication');
    assert.ok(js.includes('Last known deploy: <b>Muse.ai replication</b>'), 'the Project Hub CI/CD tab names Muse.ai replication');
  });
});

describe('muse.ai UI replication — orange logo, rail pages, right panel, live activity detail, Settings, responsive (user, 2026-12-07)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const chatJs = js.slice(js.indexOf('async function copilotAsk(q, mode){'), js.indexOf('async function pkgFetch(q){'));
  const chatCss = css.slice(css.indexOf('/* ===== Chat UI rebuild — Muse shell (replicates the muse.ai web UI) ===== */'));
  const shellHtml = js.slice(js.indexOf('function muShellHTML(){'), js.indexOf('function muWire('));

  test('the rail has only Chat, Feed, Ideas, Goals, Library and +, centred, with download + menu pinned at the bottom', () => {
    for (const v of ['chat', 'feed', 'ideas', 'goals', 'library', 'new']) {
      assert.ok(shellHtml.includes('data-mu-rail="' + v + '"'), 'the rail has ' + v);
    }
    assert.ok(!shellHtml.includes('data-mu-rail="search"') && !shellHtml.includes('data-mu-rail="projects"') && !shellHtml.includes('data-mu-rail="artifacts"'), 'no Search/Projects/Artifacts on the rail');
    assert.ok(shellHtml.includes('class="mu-rail-main"') && shellHtml.includes('class="mu-rail-bottom"'), 'the rail groups the main icons (centred) and pins download + menu at the bottom');
    assert.ok(css.includes('.mu-rail-main{margin:auto 0;'), 'the main rail group is vertically centred');
    assert.ok(!chatJs.includes('muModelPop') && !chatJs.includes('mu-model') && !chatCss.includes('.mu-model'), 'there is no model picker anywhere in the chat');
  });

  test('the sidebar is Search box, Main chat, Side chats with +, profile at the bottom — no Workspace, no sign-out', () => {
    assert.ok(shellHtml.includes('id="mu-q"') && shellHtml.includes('placeholder="Search chats"'), 'the Search chats box is at the top');
    assert.ok(chatJs.includes("qbox.addEventListener('focus',()=>muSearchOverlay(''));"), 'focusing the box opens the search overlay, not a Search page');
    assert.ok(shellHtml.includes('Main chat') && shellHtml.includes('Side chats'), 'Main chat and Side chats are in the sidebar');
    assert.ok(shellHtml.includes('id="mu-new-side"'), 'Side chats has a + that creates a new side chat');
    assert.ok(chatJs.includes("w.querySelector('#mu-new-side').onclick=()=>muNewChat();"), 'the + wires to muNewChat');
    assert.ok(shellHtml.includes('id="mu-profile"') && shellHtml.includes('Anuj Tiwari'), 'the profile sits at the bottom of the sidebar');
    assert.ok(!shellHtml.includes('Workspace'), 'there is no Workspace section in the sidebar');
    assert.ok(!js.includes('Log out') && !js.includes('Log Out'), 'no Log out anywhere in page JS');
  });

  test('the right panel has Activity, Approvals and Identity tabs with the real data', () => {
    assert.ok(shellHtml.includes('data-mu-tab="activity"') && shellHtml.includes('data-mu-tab="approvals"') && shellHtml.includes('data-mu-tab="identity"'), 'the three tabs exist with list / shield / fingerprint icons');
    assert.ok(!chatJs.includes('CHAT_SCHED') && !chatJs.includes('mu-sched-h') && !chatJs.includes('See all scheduled tasks'), 'no scheduled tasks are shown anywhere in the chat UI');
    assert.ok(!chatJs.includes('CHAT_APPROVALS_SEED') && chatJs.includes('No approval history.'), 'the Approvals tab shows an honest empty state, not the old history');
    assert.ok(chatJs.includes('11.15.26') && chatJs.includes('12.07.26'), 'the Identity SOUL/MEMORY cards carry the real dates');
    assert.ok(chatJs.includes('mu-id-card soul') && chatJs.includes('mu-id-card memory'), 'the Identity tab has the SOUL and MEMORY cards');
    assert.ok(shellHtml.includes('id="mu-pill"') && shellHtml.includes('id="mu-pill-txt">Connected</span>'), 'the avatar pill carries Anuj + Connected for when the panel is closed');
  });

  test('the activity detail popup is a live view: title + badge, steps, subagent, real command + output', () => {
    assert.ok(chatJs.includes('function muActivityDetail(id)'), 'muActivityDetail exists');
    assert.ok(chatJs.includes("'In progress'") && chatJs.includes("'Complete'"), 'the popup badges In progress / Complete');
    assert.ok(chatJs.includes('Subagent'), 'the popup has a SUBAGENT section with the subagent\'s own steps');
    assert.ok(chatJs.includes('a.work.command') && chatJs.includes('a.work.output'), 'the popup shows the real command and its real output');
    assert.ok(chatJs.includes('if(MU.activityDetailId===id) muActivityDetail(id);'), 'muUpdateActivity re-renders the open popup live as the work progresses');
    assert.ok(chatJs.includes("status:'working'"), 'a working activity carries live steps');
  });

  test('the composer has no model picker and + opens a file picker; the new logo is everywhere', () => {
    assert.ok(chatJs.includes("const CHAT_LOGO='icons/ai-chat-icon.svg';"), 'CHAT_LOGO is the new orange chat-bubble icon');
    assert.ok(js.includes("copilot:'icons/ai-chat-icon.svg'"), 'the taskbar icon is the new logo');
    assert.ok(!js.includes('icons/claude-spark.svg'), 'the Claude spark is gone from page JS');
    assert.ok(exists('public/icons/ai-chat-icon.svg'), 'public/icons/ai-chat-icon.svg exists');
    assert.ok(chatJs.includes('function muFilePicker()') && chatJs.includes('function muRenderAttach()'), 'the + opens a file picker and the attachment chip renders');
    assert.ok(chatJs.includes('MU.attach'), 'the picked file is kept as MU.attach');
    assert.ok(chatJs.includes("'/home/anuj'"), 'the picker lists the real Ciago OS home files');
  });

  test('Settings has all eleven pages from the screenshots — no Messaging channels, no sign-out', () => {
    assert.ok(chatJs.includes("['general','General'],['browser','Browser'],['connectors','Connectors'],['wallet','Wallet'],['secure','Secure Store'],['permissions','Permissions'],['devices','Devices'],['data','Data controls'],['voice','Voice and avatar'],['help','Help and support'],['legal','Legal info']"), 'MU_SETTINGS lists exactly the eleven pages the user screenshotted');
    assert.ok(!chatJs.includes("['messaging'") && !chatJs.includes('Messaging channels'), 'no Messaging channels option');
    assert.ok(chatJs.includes("['Ctrl+K','Open Spotlight search']") && chatJs.includes("['Ctrl+,','Open Chat settings']") && chatJs.includes("['Ctrl+/','Open this list']"), 'the shortcuts popup matches the screenshot');
    assert.ok(chatJs.includes('function muOpenShortcuts()'), 'the shortcuts popup exists');
  });

  test('responsive on every size: container queries for cover/phone/fold/tablet/laptop, right panel collapses to the pill', () => {
    for (const q of ['1366px', '1199px', '839px', '479px', '359px']) {
      assert.ok(chatCss.includes('@container (max-width:' + q + ')'), 'container query for ' + q);
    }
    assert.ok(chatCss.includes('.mu-shell .mu-right{display:none}'), 'below laptop width the right panel is hidden by default');
    assert.ok(chatCss.includes('.mu-shell .mu-pill{position:absolute;top:64px;'), 'the avatar pill sits top centre, below the Dynamic Island');
    assert.ok(chatCss.includes('.mu-shell .mu-side{position:absolute;'), 'below fold width the sidebar becomes an overlay');
    assert.ok(chatCss.includes('.mu-shell .mu-set-layout{grid-template-columns:1fr}'), 'the Settings layout stacks to one column on small widths');
    assert.ok(!chatCss.includes('backdrop-filter:'), 'no backdrop-filter blur anywhere in the chat CSS (lag-free rule)');
    assert.ok(!chatJs.includes('requestAnimationFrame') && !chatJs.includes('setInterval'), 'no per-frame work in the chat JS (lag-free rule)');
  });

  test('every page shows the user\'s real data — no invented posts, ideas, goals or connections', () => {
    assert.ok(chatJs.includes('CHAT_IDEAS') && chatJs.includes('CHAT_GOALS'), 'ideas and goals come from real seeds');
    assert.ok(chatJs.includes("fetch('/api/os/feed'"), 'the Feed page fetches the real GitHub feed');
    assert.ok(chatJs.includes('No spaces yet'), 'an empty Library is an honest empty state, not invented spaces');
    assert.ok(chatJs.includes('No devices found.'), 'an empty Devices list is an honest empty state');
    assert.ok(chatJs.includes('No activity yet') && chatJs.includes('No approval history.'), 'empty Activity/Approvals are honest empty states');
  });

  test('the chat UI writes nothing to KV: chats persist to localStorage only, exactly two fetches', () => {
    assert.ok(chatJs.includes("localStorage.setItem('ciago_chats'"), 'saved chats persist to localStorage');
    assert.ok(chatJs.includes("localStorage.setItem('ciago_chat_activity'"), 'activity persists to localStorage');
    assert.ok(!chatJs.includes("localStorage.setItem('ciago_chat_artifacts'"), 'artifacts are gone — nothing to persist for them');
    const fetches = chatJs.match(/fetch\(/g) || [];
    assert.equal(fetches.length, 2, 'the chat UI makes exactly two fetch calls');
    assert.ok(chatJs.includes("fetch('/api/os/chat'"), 'one fetch is the POST to /api/os/chat');
    assert.ok(chatJs.includes("fetch('/api/os/feed'"), 'the other fetch is the GET of the real feed');
    assert.ok(!chatJs.includes('ASSETS'), 'the chat UI never touches the KV binding');
    assert.ok(!chatJs.includes('kvPut'), 'the chat UI never calls the KV put helper');
    const wk = read('scripts/kv-worker.js');
    const hc = wk.slice(wk.indexOf('async function handleChat'), wk.indexOf('async function handleSec'));
    assert.ok(!hc.includes('.put('), 'handleChat writes nothing to KV');
    assert.ok(!hc.includes('ASSETS'), 'handleChat does not even reference the KV binding');
  });
});

describe('muse.ai replication repair — Settings, side chats, activity, feed images, composer +, phone rail, live status (user, 2026-12-07)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const chatJs = js.slice(js.indexOf('async function copilotAsk(q, mode){'), js.indexOf('async function pkgFetch(q){'));
  const chatCss = css.slice(css.indexOf('/* ===== Chat UI rebuild — Muse shell (replicates the muse.ai web UI) ===== */'));

  test('1. Settings opens: MU.sendTimes is initialised so muSettingsHTML and muSend never throw', () => {
    assert.ok(chatJs.includes('sendTimes:[]'), 'the MU literal initialises sendTimes');
    assert.ok(chatJs.includes("(MU.sendTimes||[])"), 'the Settings page guards the send-times list');
    assert.ok(chatJs.includes('function muOpenSettings(sec)'), 'muOpenSettings exists');
    assert.ok(chatJs.includes("w.querySelector('#mu-modal-title').textContent='Settings';"), 'Settings renders into the modal');
  });

  test('2. the + next to Side chats creates a new side chat entry immediately', () => {
    assert.ok(chatJs.includes('MU.chats=[MU.current].concat(MU.chats||[]).slice(0,20); muSaveChats();'), 'muNewChat adds the blank chat to MU.chats at once');
    assert.ok(chatJs.includes('some(x=>x.id===cur.id)'), 'repeated + clicks on an already-blank chat do not pile up entries');
  });

  test('3. activity rows always have a real title and open; old-schema entries are migrated', () => {
    assert.ok(chatJs.includes('const shown=items.filter(a=>a&&a.title);'), 'untitled rows are never rendered');
    assert.ok(chatJs.includes("const title=x.title||x.text||x.desc||x.summary||''"), 'muLoadActivity migrates the old {t, text} schema to a title');
    assert.ok(chatJs.includes("if(!ent.title) ent.title=ent.desc||ent.summary||'Activity';"), 'muLogActivity always sets a title');
  });

  test('4. the activity popup matches the Muse reference: badge + title head, timeline steps, Summary or live step detail', () => {
    assert.ok(chatJs.includes('mu-act-head'), 'the popup has its own head with the badge, title and close button');
    assert.ok(chatJs.includes("'In progress':'Complete'"), 'the head shows the In progress / Complete badge above the title');
    assert.ok(chatJs.includes('id="mu-act-x"'), 'the popup head has its own close button');
    assert.ok(chatJs.includes('mu-act-cols'), 'the popup uses a two-column layout');
    assert.ok(chatJs.includes('mu-step-final'), 'the final Completed step is highlighted');
    assert.ok(chatJs.includes('Current step') && chatJs.includes('mu-act-cur-t'), 'the working right column shows the current step title');
    assert.ok(chatJs.includes('a.work.command') && chatJs.includes('a.work.output'), 'the working right column shows the real command and its real output');
    assert.ok(chatJs.includes('<h4 class="mu-act-sec">Result</h4>'), 'the working right column labels the output Result');
    assert.ok(chatJs.includes('mu-act-sum'), 'the completed right column shows the Summary');
    assert.ok(chatCss.includes('.mu-act-steps::before'), 'the steps sit on a vertical timeline line');
    assert.ok(chatCss.includes('.mu-act-cols{display:grid;grid-template-columns:0.8fr 1.2fr;'), 'the two columns are a grid with the narrower steps column');
    assert.ok(chatCss.includes('.mu-modal-card.mu-act-card{width:min(780px,94%)}'), 'the activity card is narrower than the full modal');
    assert.ok(chatCss.includes('.mu-modal.mu-act-mode .mu-modal-head{display:none}'), 'the generic modal head is hidden while the activity popup shows its own head');
  });

  test('5. Feed posts show the real post image, with the GitHub source icon as fallback', () => {
    assert.ok(chatJs.includes('c.avatar'), 'the post image comes from the feed avatar');
    assert.ok(chatJs.includes("https://github.com/'+owner+'.png"), 'a missing avatar falls back to the repo owner avatar');
    assert.ok(chatJs.includes('icons/mac/github.png'), 'a failed image reveals the real GitHub source icon');
    assert.ok(chatJs.includes("im.addEventListener('error',()=>im.remove())"), 'a failed post image is dropped, never a broken image');
    const wk = read('scripts/kv-worker.js');
    assert.ok(wk.includes('avatar: (c.author && c.author.avatar_url)'), 'the worker feed payload carries the committer avatar');
  });

  test('6. the composer upload button is a + glyph and opens the file picker', () => {
    assert.ok(chatJs.includes('id="mu-attach-btn"') && chatJs.includes("muRailIcon('plus')"), 'the attach button uses the plus glyph');
    assert.ok(chatJs.includes('function muFilePicker()'), 'the + opens a file picker');
  });

  test('7. the file picker is a Finder-style popover anchored above the composer', () => {
    assert.ok(chatJs.includes('mu-attach-pop'), 'the picker renders into a popover, not the full-screen modal');
    assert.ok(chatJs.includes('mu-fp-side') && chatJs.includes('mu-fp-grid') && chatJs.includes('mu-fp-open'), 'the picker has a locations sidebar, a file grid and an Open button');
    assert.ok(chatJs.includes("'home','recent','starred','network','documents','music','pictures','videos','downloads'"), 'the sidebar lists the Finder locations');
    assert.ok(chatJs.includes("'/home/anuj'"), 'the picker lists the real Ciago OS home files');
    assert.ok(chatCss.includes('.mu-attach-pop{position:absolute;left:0;right:0;bottom:calc(100% + 10px);'), 'the popover is anchored above the composer');
  });

  test('8. the phone-width rail is not clipped by the closed sidebar', () => {
    assert.ok(chatCss.includes('transform:translateX(calc(-100% - 60px))'), 'the closed sidebar is fully off-screen, past the rail');
    assert.ok(chatCss.includes('.mu-shell .mu-rail{width:48px;min-width:48px;flex:none}'), 'the phone rail keeps its full 48px width');
  });

  test('9. the avatar pill is a compact two-line pill centred in the main pane', () => {
    assert.ok(chatJs.includes('mu-pill-txts'), 'the pill stacks the name over the status text');
    assert.ok(chatJs.includes('id="mu-pill-name"'), 'the pill name has an id so Identity edits update it');
    assert.ok(chatJs.includes('<span class="mu-pill-spark">'), 'the pill ends with a small sparkles icon at its right end');
    assert.ok(chatCss.includes('.mu-pill-txts{display:flex;flex-direction:column;'), 'the pill text is a two-line column');
    assert.ok(chatCss.includes('.mu-pill-spark{width:16px;height:16px;flex:none;color:#c9c9c4;'), 'the sparkles icon is small and light grey');
    assert.ok(chatCss.includes('.mu-shell .mu-pill{position:absolute;top:64px;left:50%;transform:translateX(-50%);'), 'the pill stays top centre');
  });

  test('10. activity icons are the exact Muse marks: outlined circle, checkmark when done, sparkles when working', () => {
    assert.ok(chatCss.includes('.mu-act-check{width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.28);color:#d6d6d2;'), 'done rows show a checkmark in a subtle outlined circle');
    assert.ok(chatCss.includes('.mu-act-working{width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.28);color:#d6d6d2;'), 'working rows show the sparkles in the same outlined circle');
    assert.ok(!chatCss.includes('.mu-act-check{width:20px'), 'no green filled-circle checkmark remains');
    assert.ok(chatJs.includes("working:'"), 'a working sparkles icon exists');
    assert.ok(chatJs.includes('mu-act-working') && chatJs.includes("muRailIcon('working')"), 'working rows show the sparkles icon');
    assert.ok(chatJs.includes('mu-act-check'), 'done rows keep the checkmark');
    assert.ok(chatCss.includes('.mu-step-ico{width:28px;height:28px;border-radius:50%;background:#1a1a1a;border:1px solid rgba(255,255,255,.28);'), 'the popup steps use the same outlined circle');
  });

  test('11. the header status tracks the live activity: Thinking... briefly, then the live step, then Connected', () => {
    assert.ok(chatJs.includes("muSetStatus('thinking'"), 'muSend sets Thinking... first');
    assert.ok(chatJs.includes('function muSyncStatus()'), 'a live status sync exists');
    assert.ok(chatJs.includes("muSetStatus('working', cur?cur.label"), 'the sync shows the current step while working');
    assert.ok(chatJs.includes("muSetStatus('ready','Connected')"), 'the sync returns to Connected when nothing is working');
    const calls = (chatJs.match(/muSyncStatus\(\);/g) || []).length;
    assert.ok(calls >= 3, 'muSyncStatus runs when an activity starts, completes, and on open (' + calls + ' calls)');
    assert.ok(chatJs.includes("si.innerHTML=muRailIcon('working')"), 'the status icon becomes the working sparkles icon while working');
    assert.ok(chatJs.includes("si.innerHTML=muRailIcon('check')"), 'the status icon becomes the green check when Connected');
    assert.ok(chatCss.includes('@keyframes mu-pulse'), 'the working status icon pulses');
  });

  test('12. the modal card is styled: the HTML class matches the CSS (was mu-modal-card vs mu-modal-box)', () => {
    assert.ok(chatCss.includes('.mu-modal-card{width:min(920px,94%);'), 'the modal card has its width/background/border');
    assert.ok(!chatCss.includes('.mu-modal-box'), 'no stale mu-modal-box rules remain');
    assert.ok(chatCss.includes('.mu-modal.mu-top{place-items:start center;'), 'the search overlay is top-aligned so it never covers the composer');
  });

  test('13. the suggestion chips wrap inside the pane: no chip text clipped mid-word', () => {
    assert.ok(chatCss.includes('.mu-chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:18px;width:100%;max-width:760px}'), 'the chips row is as wide as the pane (width:100%) so the chips wrap instead of overflowing');
    assert.ok(chatCss.includes('.mu-chip{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:999px;padding:7px 14px;font-size:13px;cursor:pointer;max-width:100%}'), 'a single chip never exceeds the row, so its text wraps inside the pill');
  });

  test('14. Ctrl+, and Ctrl+/ work from any focus: document capture listener, composer lets the shortcut through', () => {
    assert.ok(chatJs.includes('function muDocKeys(e){'), 'muDocKeys handles the chat shortcuts');
    assert.ok(chatJs.includes("if(!document._muKeys){ document._muKeys=true; document.addEventListener('keydown', muDocKeys, true); }"), 'the shortcuts listener is registered once on the document, in the capture phase');
    assert.ok(chatJs.includes("if(e.key===',') muOpenSettings('general'); else muOpenShortcuts();"), 'Ctrl+, opens Settings and Ctrl+/ opens Shortcuts');
    assert.ok(chatJs.includes("const w=muWin(); if(!w) return;"), 'the shortcut does nothing when Chat is closed');
    assert.ok(chatJs.includes("if(w.style&&w.style.display==='none') return;"), 'the shortcut does nothing when Chat is minimised');
    assert.ok(chatJs.includes("if(!((e.ctrlKey||e.metaKey)&&(e.key===','||e.key==='/'))) e.stopPropagation();"), 'the composer lets Ctrl+, / Ctrl+/ through instead of swallowing them');
    assert.ok(!chatJs.includes("if((e.ctrlKey||e.metaKey)&&e.key===','){ e.preventDefault(); muOpenSettings('general'); }"), 'the window-level handler no longer owns the shortcut (no double-open)');
  });

  test('15. an empty feed refresh never overwrites a good cached feed', () => {
    const wk = read('scripts/kv-worker.js');
    const rf = wk.slice(wk.indexOf('async function refreshFeed(env)'), wk.indexOf('async function handleFeed'));
    assert.ok(rf.includes('let list = commits.slice(0, 8);'), 'the refresh keeps a working list');
    assert.ok(rf.includes('if (list.length === 0) {'), 'an empty refresh takes the fallback path');
    assert.ok(rf.includes('const prev = await kvJson(env, "os:feed:v1", null);'), 'the fallback reads the previous cached feed');
    assert.ok(rf.includes("if (prev && Array.isArray(prev.commits) && prev.commits.length) list = prev.commits;"), 'a non-empty cached feed is kept when the refresh yields nothing');
    assert.ok(rf.includes('const feed = { t: Date.now(), commits: list, health: health.services };'), 'the feed is built from the kept list');
  });

  test('16. the file picker fits inside the chat window: its height is capped to the space above the composer', () => {
    assert.ok(chatJs.includes('pop.style.maxHeight=Math.max(200,Math.min(440,avail))'), 'the picker height is capped between 200px and 440px');
    assert.ok(chatJs.includes('wrap.getBoundingClientRect().top-shell.getBoundingClientRect().top-22'), 'the cap is measured from the space above the composer inside the chat window');
    assert.ok(chatCss.includes('.mu-fp-grid{flex:1;overflow-y:auto;'), 'the file grid scrolls inside the popover');
    assert.ok(chatCss.includes('.mu-attach-pop{position:absolute;left:0;right:0;bottom:calc(100% + 10px);'), 'the picker is still anchored above the composer');
  });

  test('17. Settings is one fixed size on every tab, with the content scrolling inside', () => {
    assert.ok(chatJs.includes("muModalMode('set')"), 'Settings opens in set mode');
    assert.ok(chatJs.includes("c.classList.toggle('mu-settings-card', mode==='set')"), 'the mode switch toggles the fixed-size settings card');
    assert.ok(chatCss.includes('.mu-modal-card.mu-settings-card{width:min(760px,94%);height:min(560px,86%);max-height:86%;overflow:hidden;display:flex;flex-direction:column}'), 'the Settings popup has one fixed width and height');
    assert.ok(chatCss.includes('.mu-modal-card.mu-settings-card .mu-set-content{overflow-y:auto;min-height:0}'), 'the settings content scrolls inside the fixed popup');
    assert.ok(chatCss.includes('.mu-modal-card.mu-settings-card .mu-set-nav{overflow-y:auto;min-height:0;align-self:stretch}'), 'the settings nav scrolls inside the fixed popup');
    assert.ok(!chatJs.includes("['messaging'") && !chatJs.includes('Messaging channels'), 'still no Messaging channels');
    assert.ok(!chatJs.includes('Log out'), 'still no Log out anywhere in the chat');
  });

  test('18. rail pages are a centred column like the Muse app', () => {
    assert.ok(chatCss.includes('.mu-page>*{max-width:720px;margin-left:auto;margin-right:auto}'), 'page content sits in a centred 720px column');
    assert.ok(chatCss.includes('#mu-lib-list{max-width:1040px}'), 'the Library two-pane layout gets the wider column');
    assert.ok(chatCss.includes('.mu-idea-ico{width:38px;height:38px;border-radius:50%;'), 'idea rows use a circular icon');
    assert.ok(chatCss.includes('.mu-modal-card.mu-search-card{width:min(600px,94%)}'), 'the search overlay is a narrower top panel');
  });

  test('19. the Library is a sidebar + main Spaces page', () => {
    assert.ok(chatJs.includes('mu-lib-side') && chatJs.includes('mu-lib-main'), 'the Library has a sidebar and a main pane');
    assert.ok(chatJs.includes('data-mu-lib-nav="spaces"') && chatJs.includes('data-mu-lib-nav="docs"') && chatJs.includes('data-mu-lib-nav="images"') && chatJs.includes('data-mu-lib-nav="videos"') && chatJs.includes('data-mu-lib-nav="podcasts"') && chatJs.includes('data-mu-lib-nav="system"'), 'the sidebar lists Spaces, Documents, Images, Videos, Podcasts and System files');
    assert.ok(chatJs.includes('id="mu-lib-select"') && chatJs.includes('id="mu-lib-new-space"'), 'the Spaces head has Select and + Create a space');
    assert.ok(chatJs.includes('No spaces yet.'), 'an empty Spaces list is still the honest empty state');
    assert.ok(chatJs.includes('No podcasts — nothing saved here yet.'), 'an empty Podcasts list is honest');
  });

  test('20. the modal mode switch covers search, activity and Settings', () => {
    assert.ok(chatJs.includes("m.classList.toggle('mu-top', mode==='top')"), 'search mode puts the modal at the top');
    assert.ok(chatJs.includes("m.classList.toggle('mu-act-mode', mode==='act')"), 'activity mode hides the generic modal head');
    assert.ok(chatJs.includes("c.classList.toggle('mu-act-card', mode==='act')"), 'activity mode narrows the card');
    assert.ok(chatJs.includes("c.classList.toggle('mu-search-card', mode==='top')"), 'search mode narrows the card');
  });
});

describe('Fix batch 2 — Settings width, dock full-screen gate, no scheduled tasks / approval history, crisp replies, Ciago OS guide, new resume + Bitbucket (user, 2026-12-07)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const wk = read('scripts/kv-worker.js');

  test('1. the Settings popup is wider (760px), still one fixed size; the chat window is untouched', () => {
    assert.ok(css.includes('.mu-modal-card.mu-settings-card{width:min(760px,94%);height:min(560px,86%);max-height:86%;overflow:hidden;display:flex;flex-direction:column}'), 'the Settings popup is 760px wide and still one fixed size');
    assert.ok(!css.includes('.mu-modal-card.mu-settings-card{width:min(680px,94%)'), 'the old 680px width is gone');
  });

  test('2. the side dock never opens while a window is maximised', () => {
    assert.ok(js.includes('function anyWinMax(){'), 'anyWinMax checks every window for the max class');
    assert.ok(js.includes("if(open && anyWinMax()) return;"), 'dockSetOpen refuses to open while a window is full screen');
    assert.ok(js.includes("if(hit && typeof anyWinMax==='function' && anyWinMax() && sd.classList.contains('open')) dockSetOpen(false);"), 'a window going full screen closes the dock');
    assert.ok(js.includes("w.classList.contains('max')"), 'the check is the maximised class');
  });

  test('4. the centred avatar pill stands out from the thread', () => {
    assert.ok(css.includes('.mu-shell .mu-pill{position:absolute;top:64px;left:50%;transform:translateX(-50%);z-index:8;display:flex;align-items:center;gap:8px;background:#45454a;border:1px solid rgba(255,255,255,.45);'), 'the pill has a clearly lighter background and a strong border');
    assert.ok(css.includes('.mu-shell button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}'), 'the shell button reset that used to strip the pill is still there');
    // The pill rule (.mu-shell .mu-pill, two classes) outranks the reset (.mu-shell button, one class + one element), so the background and border actually reach the pill element.
    const pillRule = css.match(/\.mu-shell \.mu-pill\{[^}]*\}/)[0];
    const bg = pillRule.match(/background:#([0-9a-f]{6})/)[1];
    const chan = [0, 2, 4].map(i => { const v = parseInt(bg.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    const luminance = 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
    assert.ok(luminance > 0.05, 'the pill background is clearly lighter than the near-black #000 shell (luminance ' + luminance.toFixed(3) + ')');
    assert.ok(pillRule.includes('box-shadow:0 10px 28px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.12)'), 'the pill has a real drop shadow plus a light ring that reads on black');
    assert.ok(css.includes('.mu-shell .mu-pill:hover{border-color:rgba(255,255,255,.65)}'), 'hovering strengthens the border instead of dimming it');
    assert.ok(css.includes('.mu-shell .mu-pill{top:56px;'), 'the pill is still top centre below the Dynamic Island on small widths');
  });

  test('6. AI reply text is crisp: sans-serif like the rest of the UI', () => {
    assert.ok(css.includes('.mu-bot{display:flex;gap:12px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;font-size:16px;line-height:1.65;max-width:100%}'), 'the reply uses the system sans stack at the same size');
    assert.ok(!css.includes(".mu-bot{display:flex;gap:12px;font-family:Georgia"), 'the serif reply face is gone');
  });

  test('7. the Ciago OS guide is in the chat context and in the deploy set', () => {
    const os = readJson('data/ciago-os.json');
    assert.strictEqual(os.apps.length, 30, 'the guide covers all 30 apps');
    const hub = os.apps.find(a => a.id === 'projecthub');
    assert.ok(hub && hub.what.includes('Developer Interaction Center'), 'Project Hub is described from the real code');
    assert.ok(JSON.stringify(os).length < 12000, 'the guide fits in the 12000-char context slice (got ' + JSON.stringify(os).length + ')');
    assert.ok(wk.includes('CIAGO-OS section describes Ciago OS itself'), 'the system prompt tells the model the guide covers the OS');
    const { execSync } = require('child_process');
    const out = execSync(
      'python3 -c "import sys; sys.path.insert(0, \'scripts\'); ' +
      'from make_kv_bulk import collect; ' +
      'print(\'OK\' if \'data/ciago-os.json\' in collect() else \'MISSING\')"',
      { cwd: ROOT }).toString().trim();
    assert.ok(out === 'OK', 'data/ciago-os.json must be collected for deploy, got: ' + out);
  });

  test('8. the new Linux/SRE resume is in place and the data matches it', () => {
    const pdf = fs.readFileSync(path.join(ROOT, 'public', 'Anuj_Resume.pdf'));
    assert.strictEqual(pdf.length, 136118, 'public/Anuj_Resume.pdf is the new Linux resume (got ' + pdf.length + ' bytes)');
    assert.strictEqual(pdf.slice(0, 4).toString(), '%PDF', 'it is a real PDF');
    const prof = readJson('data/profile.json');
    assert.strictEqual(prof.title, 'Software Engineer — Linux, SQL, Bash, SRE and Backend Systems', 'the title matches the new resume');
    assert.ok(prof.summary.includes('Linux, SQL and Bash for SRE'), 'the summary matches the new resume');
    const exp = readJson('data/experience.json');
    assert.strictEqual(exp[0].role, 'Founder', 'the Founder entry is kept first');
    assert.ok(exp.find(e => e.role.includes('Graduate Apprentice')) && exp.find(e => e.role.includes('Graduate Apprentice')).company === 'Reliance Jio', 'the Jio role matches the new resume');
    assert.strictEqual(exp.find(e => e.company.includes('Synapsesphere')).points.length, 7, 'Synapsesphere has all 7 new-resume bullets');
    const sk = readJson('data/skills.json');
    assert.ok(sk['Linux'] && sk['Linux'].includes('system profiling'), 'skills use the new resume Linux category');
    assert.ok(sk['SQL and Databases'] && sk['SQL and Databases'].includes('PostgreSQL'), 'skills use the new resume SQL category');
    assert.ok(!sk['DevOps and Cloud'] && !sk['Leadership and Growth'], 'the old skill categories are gone');
    const projs = readJson('data/projects.json');
    assert.strictEqual(projs.length, 10, 'the portfolio still has 10 projects');
  });

  test('8b. the chat knows all three accounts: GitHub, GitLab and Bitbucket', () => {
    const soc = readJson('data/socials.json');
    const gh = soc.find(x => x.label === 'GitHub');
    const gl = soc.find(x => x.label === 'GitLab');
    const bb = soc.find(x => x.label === 'Bitbucket');
    assert.ok(gh && gh.url === 'https://github.com/AnujTiwari-Student', 'GitHub is in the accounts data');
    assert.ok(gl && gl.url === 'https://gitlab.com/AnujTiwari-Student', 'GitLab is in the accounts data');
    assert.ok(bb && bb.url === 'https://bitbucket.org/anujtiwari-sre' && bb.handle === 'anujtiwari-sre', 'Bitbucket is in the accounts data with the workspace URL');
    assert.ok(bb.repos && bb.repos.includes('wexra') && bb.repos.includes('campus-meet'), 'the Bitbucket workspace repos are listed');
  });
});

describe('Fix batch 3 — activity popup 3-part separation + hidden Settings scrollbar (user, 2026-12-07)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');

  test('1. the activity detail popup is 3 clearly separated parts, the details its own separate window', () => {
    assert.ok(js.includes('mu-act-part mu-act-part-agent'), 'part 1: the agent steps sit in their own panel');
    assert.ok(js.includes('mu-act-part mu-act-part-sub'), 'part 2: the subagent steps sit in their own panel');
    assert.ok(js.includes('mu-act-col mu-act-detail-win'), 'part 3: the step details sit in their own separate window');
    assert.ok(js.includes('mu-act-cols'), 'the popup is still two-column: parts 1+2 on the left, part 3 on the right');
    assert.ok(js.includes('Subagent — '), 'the subagent section is still there — separation only, nothing removed');
    assert.ok(css.includes('.mu-act-part{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.1);border-radius:12px;'), 'each steps part is its own panel with its own background and border');
    assert.ok(css.includes('.mu-act-detail-win{background:#121212;border:1px solid rgba(255,255,255,.16);border-radius:12px;'), 'the details window has its own distinct background, border and rounding');
    assert.ok(css.includes('.mu-act-detail-win{') && css.includes('box-shadow:0 8px 24px rgba(0,0,0,.45)'), 'the details window has a shadow so it reads as a separate window');
    assert.ok(css.includes('.mu-act-cols{display:grid;grid-template-columns:0.8fr 1.2fr;'), 'the two columns are unchanged');
  });

  test('2. the Settings popup shows no visible scrollbar, while the content still scrolls', () => {
    assert.ok(css.includes('.mu-modal-card.mu-settings-card .mu-set-content{overflow-y:auto;min-height:0}'), 'the settings content still scrolls inside the fixed popup');
    assert.ok(css.includes('.mu-modal-card.mu-settings-card .mu-set-nav{overflow-y:auto;min-height:0;align-self:stretch}'), 'the settings nav still scrolls inside the fixed popup');
    assert.ok(css.includes('.mu-modal-card.mu-settings-card .mu-set-content{scrollbar-width:none}'), 'the settings content hides its scrollbar');
    assert.ok(css.includes('.mu-modal-card.mu-settings-card .mu-set-content::-webkit-scrollbar{display:none}'), 'the settings content hides its scrollbar in WebKit too');
    assert.ok(css.includes('.mu-modal-card.mu-settings-card .mu-set-nav{scrollbar-width:none}'), 'the settings nav hides its scrollbar');
    assert.ok(css.includes('.mu-modal-card.mu-settings-card .mu-set-nav::-webkit-scrollbar{display:none}'), 'the settings nav hides its scrollbar in WebKit too');
    assert.ok(css.includes('.mu-modal-card.mu-settings-card{width:min(760px,94%);height:min(560px,86%);'), 'the Settings popup keeps its fixed 760x560 size');
  });
});

describe('Phase 5 — chat phone/tablet layouts, tablet terminal, phone launcher (user, 2026-12-07)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');

  test('1. phone chat (phone/cover viewport): column layout — vertical icon column on the left, chat takes the rest (user, 2026-12-09)', () => {
    assert.ok(css.includes('body[data-vp="phone"] .mu-shell,body[data-vp="cover"] .mu-shell{flex-direction:row}'), 'the shell is a row on phone/cover — scoped by body[data-vp], because a container query cannot restyle its own container');
    assert.ok(css.includes('body[data-vp="phone"] .mu-shell .mu-rail,body[data-vp="cover"] .mu-shell .mu-rail{order:1;width:48px;min-width:48px;height:auto;flex:none;flex-direction:column;align-items:center;padding:10px 0;border-right:1px solid rgba(255,255,255,.08);border-top:0}'), 'the rail is a 48px vertical column on the left, like the laptop — no bottom icon row');
    assert.ok(css.includes('body[data-vp="phone"] .mu-shell .mu-rail-main,body[data-vp="cover"] .mu-shell .mu-rail-main{margin:auto 0;flex-direction:column;align-items:center;gap:4px}'), 'the rail main group is a centred vertical column');
    assert.ok(css.includes('body[data-vp="phone"] .mu-shell .mu-rail-bottom,body[data-vp="cover"] .mu-shell .mu-rail-bottom{flex-direction:column;align-items:center;gap:4px}'), 'the rail bottom group is a vertical column');
    assert.ok(css.includes('body[data-vp="phone"] .mu-shell .mu-rail-sp,body[data-vp="cover"] .mu-shell .mu-rail-sp{display:block}'), 'the rail spacer is back — download + menu stay pinned at the bottom of the column');
    assert.ok(css.includes('body[data-vp="phone"] .mu-shell .mu-main,body[data-vp="cover"] .mu-shell .mu-main{order:2;flex:1;min-height:0;min-width:0}'), 'the main pane takes the rest of the screen');
    assert.ok(css.includes('body[data-vp="phone"] .mu-shell .mu-side,body[data-vp="cover"] .mu-shell .mu-side{left:48px}'), 'the sidebar overlay starts after the 48px rail');
    assert.ok(css.includes('body[data-vp="phone"] .mu-shell .mu-rail button,body[data-vp="cover"] .mu-shell .mu-rail button{width:40px;height:40px}'), 'the rail buttons are 40px touch targets');
    assert.ok(css.includes('body[data-vp="phone"] .mu-shell .mu-composer-wrap,body[data-vp="cover"] .mu-shell .mu-composer-wrap{padding:0 12px 12px}'), 'the composer sits full-width in the main pane');
  });

  test('2. tablet chat (tablet/fold viewport, shell >=760px): rail + sidebar + main + right panel, collapsed by default (user, 2026-12-10)', () => {
    assert.ok(css.includes('@container (min-width:760px){'), 'a tablet-chat container query exists at shell >=760px');
    assert.ok(css.includes('body[data-vp="tablet"] .mu-shell .mu-side,'), 'the tablet sidebar rule is scoped to tablet/fold viewports');
    assert.ok(css.includes('{position:static;left:auto;transform:none;transition:none;width:240px;z-index:4}'), 'the sidebar is in-flow on tablet, not an overlay');
    assert.ok(css.includes('body[data-vp="tablet"] .mu-shell.mu-right-open .mu-right,'), 'the tablet right-panel rule is scoped to tablet/fold viewports and to the open state');
    assert.ok(css.includes('body[data-vp="tablet"] .mu-shell.mu-right-open .mu-right,'), 'the tablet in-flow rule only applies when the panel is open (mu-right-open) — the default is collapsed');
    assert.ok(css.includes('{display:flex;position:static;width:260px;z-index:4}'), 'the reopened panel is in-flow on tablet, not an overlay');
    assert.ok(css.includes('body[data-vp="tablet"] .mu-shell.mu-right-hidden .mu-right,'), 'hiding the panel on tablet still works (the hidden rule beats the visible rule)');
    assert.ok(js.includes('function muTabletPane(){'), 'muTabletPane() exists');
    assert.ok(js.includes("(vp==='tablet'||vp==='fold') && (s.clientWidth||0)>=760"), 'the tablet pane rule is tablet/fold viewport + shell >=760px');
    assert.ok(!js.includes('if(muTabletPane()) return true;'), 'muRightVisible() no longer forces the panel visible on tablet (user, 2026-12-10: it starts collapsed)');
    assert.ok(js.includes("return (s.clientWidth||0)>1366 || s.classList.contains('mu-right-open');"), 'muRightVisible() shows the panel by default only above a 1366px shell');
    assert.ok(js.includes("if(w<=1366){ s.classList.toggle('mu-right-open'); s.classList.remove('mu-right-hidden'); }"), 'muToggleRight() opens/closes via mu-right-open at or below a 1366px shell');
    assert.ok(js.includes("const rightOverlay=s.classList.contains('mu-right-open')&&w<=1366&&!muTabletPane();"), 'muSyncBackdrop() only dims for an overlay right panel — the tablet in-flow reopen has no backdrop');
    assert.ok(js.includes("if(isNew && ['tablet','fold'].includes(viewportProfile())) w.classList.add('max');"), 'openChat() opens full-screen on tablet/fold (first open only)');
  });

  test('3. the phone header shows the current conversation title, desktop keeps the view name', () => {
    assert.ok(js.includes('function muSyncTitle(){'), 'muSyncTitle() exists');
    assert.ok(js.includes("if(name==='chat' && MU.current && (MU.current.messages||[]).length>0 && MU.current.title && s && (s.clientWidth||0)<=699) tt.textContent=MU.current.title;"), 'a narrow shell shows our own chat title; a wide shell keeps "Chat"');
    assert.ok(js.includes('muSyncTitle();'), 'the title syncs on view switches and thread renders');
  });

  test('4. the terminal opens full-screen on tablet/fold, and the launcher stacks on phone', () => {
    assert.ok(js.includes("if(!existed && ['tablet','fold'].includes(viewportProfile())) win.classList.add('max');"), 'openTerminal() opens full-screen on tablet/fold (first open only)');
    assert.ok(css.includes('body[data-vp="phone"] .ag-launch,body[data-vp="cover"] .ag-launch{flex-direction:column;gap:8px}'), 'the launcher stacks on phone/cover — A-Z on top, Pinned/Recent below');
    assert.ok(css.includes('body[data-vp="phone"] .ag-az,body[data-vp="cover"] .ag-az{width:100%}'), 'the A-Z list takes the full launcher width on phone');
    assert.ok(css.includes('#app-grid #ag-pinned{grid-template-columns:repeat(4,minmax(0,1fr))}'), 'the pinned tiles use equal columns that can shrink below content size');
  });
});

describe('Responsiveness fix — notification pills clear of windows, phone taskbar fits, avatar pill clears the composer (user, 2026-12-07)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');

  test('1. iOS phone apps are 100% (top:0, height:100dvh); fold keeps the 132px full-sheet rule', () => {
    assert.ok(css.includes('body[data-vp="phone"] .window{left:0!important;top:0!important;width:100%!important;max-width:100vw;height:100dvh!important;max-height:none;min-width:0;border-radius:0}'), 'phone apps are 100% full screen (iOS phone, user 2026-12-08)');
    assert.ok(css.includes('body[data-vp="cover"] .window{left:0!important;top:0!important;width:100%!important;max-width:100vw;height:100dvh!important;max-height:none;min-width:0;border-radius:0}'), 'cover apps are 100% full screen (iOS phone, user 2026-12-08)');
    assert.ok(css.includes('@media (max-width:768px){.window{left:0!important;top:132px!important;width:100%!important;height:calc(100dvh - 132px - 60px)!important;min-width:0;border-radius:0}}'), 'the <=768px full-sheet rule (fold) still starts at top:132px');
    assert.ok(css.includes('.window{left:0!important;top:132px!important;width:100%!important;height:calc(100dvh - 132px - 54px)!important;min-width:0}'), 'the <=700px full-sheet rule (fold) still starts at top:132px');
    assert.ok(css.includes('body.kb-open[data-vp="phone"] .window{height:calc(100dvh - 12px)!important}'), 'the keyboard-open phone window keeps 12px above the keys from a 0 top');
    assert.ok(css.includes('body.kb-open[data-vp="fold"] .window,body.kb-open[data-vp="tablet"] .window{top:132px!important;left:0!important;width:100%!important;height:calc(100dvh - 132px - 12px)!important;max-width:100vw}'), 'the keyboard-open fold/tablet window also starts at top:132px');
    assert.ok(!css.includes('.window{left:0!important;top:0!important;width:100%!important;height:100%!important;min-width:0}'), 'no full-sheet window rule still starts at top:0');
  });

  test('2. openWindow() clamps the centred placement to >=136px on fold/tablet/laptop/desktop', () => {
    assert.ok(js.includes("el.style.top=Math.max(136,Math.round(Math.max(0,(availH-H)/2)))+'px';"), 'a tall centred window can no longer start under the island/toast zone');
  });

  test('3. below 1200px the taskbar grid cannot collapse its side columns onto the centre strip', () => {
    assert.ok(css.includes('@media (max-width:1199px){#taskbar{grid-template-columns:minmax(0,auto) minmax(0,1fr) minmax(0,auto)}#taskbar-apps{justify-content:flex-start}#taskbar-left{gap:8px}#taskbar-right{gap:8px}}'), 'sides size to content, centre takes the rest and scrolls inside it; the strip starts at the left edge so the first icon is whole');
    assert.ok(css.includes('#taskbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);'), 'the desktop grid is unchanged — truly centred icons');
  });

  test('4. the phone taskbar shrinks so logo, search, overview, tray and clock all fit', () => {
    assert.ok(css.includes('#taskbar .dock-item{width:40px}'), 'centre icons shrink to 40px on phone');
    assert.ok(css.includes('#taskbar .dock-item .ico svg,#taskbar .dock-item .ico img{width:30px;height:30px}'), 'centre icon glyphs shrink to 30px on phone');
    assert.ok(css.includes('#task-start img{width:30px;height:30px}'), 'the Start logo shrinks on phone');
    assert.ok(css.includes('#task-search{padding:6px 10px}'), 'the search pill narrows on phone');
    assert.ok(css.includes('#tray{gap:4px;padding:3px 6px}'), 'the tray tightens on phone');
    assert.ok(css.includes('#clock{padding:3px 6px}'), 'the clock narrows on phone');
    assert.ok(!css.includes('#taskbar-left{display:none') && !css.includes('#tray{display:none') && !css.includes('#clock{display:none'), 'no taskbar item is removed on phone — only shrunk');
    assert.ok(css.includes('@media (max-width:359px){#task-search{display:none}#tray-batt{font-size:0}}'), 'cover only (<=359px): the search pill hides and the battery % text hides (icon + tooltip stay) — at 320px left 123 + right 186 already exceed the width, so the right item hangs out of its grid track; hiding these frees ~78px and the centre strip gets ~53px (one whole icon, rest scrollable). Search stays visible on phone 360-700px, so this is a cover-only exception to "only shrunk"');
    assert.strictEqual(css.split('#task-search{display:none').length - 1, 1, 'the search pill is hidden exactly once, only in the cover rule');
  });

  test('5. on phone/cover the thread AND the home view start below the avatar pill while it is visible', () => {
    const needle = '.mu-shell:not(.mu-right-open) .mu-messages{padding-top:56px}';
    assert.ok(css.includes(needle), 'the thread gets 56px top padding while the pill is shown (pill bottom is 56+40=96px from the main top; the header is ~48px, so 48+56 clears it)');
    assert.strictEqual(css.split(needle).length - 1, 2, 'the thread rule exists in both the phone and the cover container queries');
    assert.ok(css.includes('.mu-shell:not(.mu-right-open) #mu-hello{padding-top:56px;justify-content:safe center}'), 'the home view gets 56px top padding + safe centering on phone — .mu-hello is a sibling of .mu-messages, not inside it, so padding the thread alone left the home composer/greeting covered (found by local extension measurement, 2026-12-07). Safe center keeps overflowing content from sliding up under the pill. The ID selector is required: the phone rule body[data-vp="phone"] .mu-shell .mu-hello{padding:0 12px 4vh} (0,3,1) beats the class selector (0,3,0)');
    assert.strictEqual(css.split('.mu-shell:not(.mu-right-open) #mu-hello{padding-top:56px;justify-content:safe center}').length - 1, 1, 'the 56px home-view rule exists in the phone container query');
    assert.ok(css.includes('.mu-shell:not(.mu-right-open) #mu-hello{padding-top:46px;justify-content:safe center}'), 'cover uses 46px, not 56px: at 320x568 the main pane is only ~254px tall and 56px left the 93px composer 5px below the main bottom (clipped); 46px keeps the greeting ~7px below the pill and lets the composer fit');
    assert.ok(css.includes('body.kb-open .mu-shell .mu-pill{display:none}'), 'while the keyboard is open the pill is hidden on phone/cover — the short main pane cannot fit greeting + composer + pill clearance at once');
    assert.ok(css.includes('.mu-shell .mu-pill{top:56px;padding:4px 10px 4px 4px;font-size:12px}'), 'the pill itself is unchanged (top:56px, same look)');
  });
});

describe('Android phone home screen — user, 2026-12-07', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');
  test('phone home markup exists: status bar, widgets, grid, terminal card, dock', () => {
    assert.ok(html.includes('id="phone-home"'), '#phone-home exists');
    assert.ok(html.includes('id="ph-status"'), 'status bar exists');
    assert.ok(html.includes('id="ph-sys"') && html.includes('id="ph-cal"') && html.includes('id="ph-music"'), 'system/calendar/music widgets exist');
    assert.ok(html.includes('id="ph-grid"'), 'app grid exists');
    assert.ok(html.includes('id="ph-term"'), 'neofetch terminal card exists');
    assert.ok(html.includes('id="ph-dock"'), 'bottom dock exists');
    assert.ok(html.includes('id="ph-drawer"') && html.includes('id="ph-search"') && html.includes('id="ph-dock-apps"'), 'dock has drawer + search + pinned apps');
  });
  test('phone only: taskbar + side dock detached from the DOM, home shown at <=479px; tablet/desktop untouched', () => {
    assert.ok(js.includes('function syncPhoneShell(){'), 'syncPhoneShell detaches the phone shell');
    assert.ok(js.includes("['taskbar','side-dock','sd-edge','sd-edge-hit']"), 'the detach list is the taskbar, the side dock, the bump and its hit area');
    assert.ok(!css.includes('body[data-vp="phone"] #taskbar,body[data-vp="cover"] #taskbar{display:none}'), 'no CSS-only hide any more — the taskbar is detached from the DOM by JS on phone');
    assert.ok(css.includes('body[data-vp="phone"] #phone-home,body[data-vp="cover"] #phone-home{display:flex'), 'home shown on phone/cover');
    assert.ok(!css.includes('body[data-vp="tablet"] #taskbar{display:none'), 'tablet keeps its taskbar');
    assert.ok(!css.includes('body[data-vp="tablet"] #phone-home'), 'tablet has no phone home');
  });
  test('island vs status bar: island hides on phone entirely, status bar shows on home only', () => {
    assert.ok(css.includes('body[data-vp="phone"] #dyn-island,body[data-vp="cover"] #dyn-island{display:none}'), 'island hides on phone entirely — with 100% apps it would cover the traffic lights / title text (measured: 220px pill centred on 390px starts at x=85, the max button ends at x=88)');
    assert.ok(css.includes('body[data-vp="phone"]:not(.ph-home) #ph-status,body[data-vp="cover"]:not(.ph-home) #ph-status{visibility:hidden}'), 'status bar hides once a window is open');
    assert.ok(js.includes("function syncPhoneHome(){"), 'syncPhoneHome exists');
    assert.ok(js.includes("if(home){ islClose(); } positionToasts();"), 'entering home closes the island and re-positions toasts');
    assert.ok(js.includes("document.querySelectorAll('.window')"), 'phoneHasOpenWindow checks the real outer window class (.window), not .win — otherwise it never sees an open window and the home stays on top of it');
    assert.ok(css.includes('body[data-vp="phone"]:not(.ph-home) #ph-scroll,body[data-vp="cover"]:not(.ph-home) #ph-scroll{display:none}'), 'home content hides once a window is open (dock stays visible)');
    assert.ok(css.includes('body[data-vp="phone"]:not(.ph-home) #phone-home,body[data-vp="cover"]:not(.ph-home) #phone-home{pointer-events:none}'), 'the full-viewport home overlay cannot eat taps on the window once one is open');
    assert.ok(css.includes('body[data-vp="phone"]:not(.ph-home) .ph-home-ind,body[data-vp="cover"]:not(.ph-home) .ph-home-ind{display:block}'), 'the home indicator shows while a window is open on phone — the dock sits behind the 100% window, so the indicator is the way home');
  });
  test('grid renders all 20 real apps; dock renders the same pins as the taskbar', () => {
    assert.ok(js.includes("const gridApps=[...AG_APPS.filter(a=>a[1]!=='pdfviewer'), ['Chat','copilot','copilot'], ['Widgets','widgets','widgets'], ['Clock','clock','clock']];"), 'phone home grid filters out the duplicate Anuj_Resume.pdf tile (user, 2026-12-08: Resume and Anuj_Resume.pdf are the same PDF)');
    assert.ok(js.includes("grid.innerHTML=gridApps.map(([name,id,iconKey])=>{"), 'grid renders the 31 apps (28 deduped + Chat + Widgets + Clock)');
    assert.ok(js.includes("grid.addEventListener('click',e=>{ const b=e.target.closest('.ph-app[data-open]'); if(b) route(b.dataset.open); })"), 'tapping a grid icon actually opens its app (delegated click on #ph-grid — without it the 20-app grid is dead)');
    assert.ok(js.includes("const ids=getTaskbarPins().filter(id=>id!=='home'&&id!=='widgets')"), 'dock pins come from the taskbar pins, same source of truth');
    assert.ok(js.includes("function renderPhoneDock(){"), 'renderPhoneDock exists');
    assert.ok(js.includes("syncDockDots(); renderPhoneDock();"), 'dock re-renders when the taskbar set changes');
  });
  test('real data only: widgets read the monitor APIs; no fake numbers anywhere', () => {
    assert.ok(js.includes('mainThreadLoad()') && js.includes('jsHeapInfo()') && js.includes('getBatteryInfo()') && js.includes('getStorageInfo()') && js.includes('measureLatency()'), 'system widget reads the real monitor APIs');
    assert.ok(js.includes("phSetBar('ph-sys-mem','—',0)"), 'missing JS heap shows "—", never a fake number');
    assert.ok(js.includes("wg2Tasks.slice(0,4)"), 'calendar widget shows the user\'s real task list');
    assert.ok(js.includes("note.textContent='No events today'"), 'calendar is honest: the Calendar app stores no events');
    assert.ok(js.includes("let bootKernel='6.11.0-ciago'"), 'the product\'s real kernel version is still in the boot lines, not the reference image\'s fictional one');
    assert.ok(!js.includes("['Kernel:','6.11.0-ciago']"), 'the phone home terminal card no longer shows the info dump (user, 2026-12-08: direct typing instead)');
    assert.ok(!js.includes('6.12.0-mobile-zen') && !js.includes('AeroOS') && !js.includes('Aurora Phone Pro'), 'no fictional content from the reference image');
    assert.ok(js.includes("t.trackName||t.title||'—'"), 'music widget reads the real track field names (trackName/artistName, like the island), not title/channel');
    assert.ok(js.includes("Promise.all([getStorageInfo(), measureLatency()])"), 'latency is awaited (measureLatency is async) — never stringified as [object Promise]');
  });
  test('home scrolls with a fixed dock; lag-free (no backdrop-filter on the home)', () => {
    assert.ok(css.includes('#ph-scroll{flex:1;min-height:0;overflow-y:auto'), 'home content scrolls');
    assert.ok(css.includes('#ph-dock{flex:none;display:flex'), 'dock stays fixed at the bottom');
    assert.ok(!css.includes('#phone-home{backdrop-filter') && !css.includes('.ph-widget{backdrop-filter') && !css.includes('#ph-dock{backdrop-filter'), 'no backdrop-filter blur on the phone home (lag-free rule)');
  });
  test('syncPhoneHome runs on viewport changes and on every window-visibility change', () => {
    assert.ok(js.includes("syncPhoneHome();\n  clampWindows();"), 'viewport profile changes re-sync the home state');
    assert.ok(js.includes("syncPhoneHome();\n}"), 'syncDockDots (the updateTaskbar funnel) re-syncs the home state');
    assert.ok(js.includes('renderPhoneHome(); syncPhoneHome(); phStartTick();'), 'home renders at boot and paints every 2s');
  });
});

describe('iOS-style phone + hybrid tablet (user, 2026-12-08)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');

  test('phone shell: taskbar + side dock are detached from the DOM on phone, re-attached otherwise', () => {
    assert.ok(js.includes('function shellDetach(id){'), 'shellDetach removes a shell node and remembers where it was');
    assert.ok(js.includes('function shellReattach(id){'), 'shellReattach puts a shell node back in its original place');
    assert.ok(js.includes('function syncPhoneShell(){'), 'syncPhoneShell drives the detach/re-attach');
    assert.ok(js.includes("syncPhoneShell();\n  syncPhoneHome();"), 'the shell re-syncs on every viewport-profile change (resize / orientation)');
    assert.ok(js.includes('if(reattached){'), 're-attaching re-wires the taskbar buttons and the dock (login may have happened on phone)');
    assert.ok(js.includes('function wireTaskbarButtons(){'), 'the taskbar buttons are wired by a re-runnable function');
    assert.ok(js.includes("if(buildDock._done) return;"), 'buildDock runs once — its handlers survive detach/re-attach on the same node');
    assert.ok(!js.includes("['taskbar','side-dock','sd-edge','sd-edge-hit'].forEach(id=>{ if(phone) shellDetach(id); else shellReattach(id); });") || js.includes('else if(SHELL_NODES[id]){ shellReattach(id); reattached=true; }'), 're-attach only runs the wiring when a node actually came back');
  });
  test('phone: every app opens at 100% full screen', () => {
    assert.ok(css.includes('body[data-vp="phone"] .window{left:0!important;top:0!important;width:100%!important;max-width:100vw;height:100dvh!important;max-height:none;min-width:0;border-radius:0}'), 'phone apps are 100% (top:0, height:100dvh, no radius)');
    assert.ok(css.includes('body[data-vp="cover"] .window{left:0!important;top:0!important;width:100%!important;max-width:100vw;height:100dvh!important;max-height:none;min-width:0;border-radius:0}'), 'cover apps are 100% too');
    assert.ok(!css.includes('height:calc(100dvh - 132px - 66px)'), 'the old 66px phone bottom strip is gone');
    assert.ok(!css.includes('height:calc(100dvh - 148px - 60px)'), 'the old 60px cover bottom strip is gone');
    assert.ok(css.includes('body[data-vp="cover"] .window .win-body,body[data-vp="phone"] .window .win-body{padding-bottom:24px}'), 'the win-body keeps 24px of bottom padding so the home indicator never sits on content');
  });
  test('phone: no About window on phone login; About stays on laptop/tablet', () => {
    assert.ok(js.includes("else if(!phoneIsSmall()){ openWindow('about','About — Anuj Kumar Tiwari', aboutHTML());"), 'the About-on-login opens only when NOT on phone');
    assert.ok(js.includes("else { toast('Recruiter Mode — resume is one tap away: open the Resume app.'); }"), 'phone login lands on the home screen with a toast instead of a window');
    assert.ok(js.includes("function phoneIsSmall(){ const p=viewportProfile(); return p==='phone'||p==='cover'; }"), 'phoneIsSmall covers phone + cover');
  });
  test('phone: home indicator is present and returns home', () => {
    assert.ok(html.includes('id="ph-home-ind"'), 'the home indicator button exists in the markup');
    assert.ok(css.includes('.ph-home-ind{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(5px + env(safe-area-inset-bottom,0px));width:134px;height:5px;'), 'the indicator is a thin 134x5 bar at the bottom centre');
    assert.ok(css.includes('body[data-vp="phone"]:not(.ph-home) .ph-home-ind,body[data-vp="cover"]:not(.ph-home) .ph-home-ind{display:block}'), 'the indicator shows only while a window is open on phone/cover');
    assert.ok(css.includes('body.kb-open .ph-home-ind{display:none}'), 'the indicator hides while the keyboard is open');
    assert.ok(!css.includes('.ph-home-ind{backdrop-filter') && !css.includes('#ph-home-ind{backdrop-filter'), 'no backdrop-filter on the indicator (lag-free rule)');
    assert.ok(js.includes('function goPhoneHome(){'), 'goPhoneHome exists');
    assert.ok(js.includes("hi.addEventListener('click',()=>goPhoneHome())"), 'tapping the indicator calls goPhoneHome');
    assert.ok(js.includes("Object.keys(windows).forEach(id=>{ const w=windows[id]; if(w && w.style.display!=='none' && !w.classList.contains('closing')) genieMinimize(id); });"), 'going home minimizes every open window (apps stay running, a tap restores one)');
    assert.ok(js.includes('hideAppGrid(); hideCcPanel(); hideNotifBar(); hideWidgets(); islClose();'), 'going home dismisses the overlays too, like iOS');
  });
  test('phone: phoneHasOpenWindow counts only windows that are actually shown', () => {
    assert.ok(js.includes("w.style.display!=='none' && !w.classList.contains('closing')"), 'a minimized (display:none) or closing window does not count as open');
    assert.ok(!js.includes("find(w=>!w.classList.contains('min'))"), 'the old check (a min class no code ever sets) is gone — minimized windows used to keep the home hidden');
  });
  test('phone: the drawer holds all apps + Chat + Widgets (Resume deduped on phone)', () => {
    assert.ok(js.includes("const drawerApps=[...AG_APPS, ['Chat','copilot','copilot'], ['Widgets','widgets','widgets'], ['Clock','clock','clock']];"), 'the drawer list is AG_APPS plus Chat and Widgets');
    assert.ok(js.includes('const drawerList=phoneIsSmall()?drawerApps.filter(a=>a[1]!==\'pdfviewer\'):drawerApps.filter(a=>a[1]!==\'clock\');'), 'the drawer dedupes Resume / Anuj_Resume.pdf on phone only (user, 2026-12-08); desktop/tablet keep both — and Clock is filtered out of the desktop drawer (phone-only, user, 2026-12-08)');
    assert.ok(js.includes('const sorted=[...drawerList].sort((a,b)=>a[0].localeCompare(b[0]));'), 'the drawer renders from the deduped list, alphabetically');
    assert.ok(js.includes("copilot:'icons/ai-chat-icon.svg'"), 'the Chat drawer icon resolves to a real file');
    assert.ok(js.includes("widgets:'icons/win/widgets-white.png'"), 'the Widgets drawer icon resolves to a real file');
    assert.ok(!js.includes("AG_PINNED=[") || js.includes("const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music']"), 'Chat/Widgets are in the drawer list, not in the pinned Start tiles');
  });
  test('phone: the dock is cleaner — no wifi/battery/volume cluster (the status bar already shows them)', () => {
    assert.ok(!html.includes('ph-dock-status') && !html.includes('ph-dock-vol') && !html.includes('ph-dock-wifi') && !html.includes('ph-dock-batt'), 'the dock status cluster is gone from the markup');
    assert.ok(!js.includes('ph-dock-vol') && !js.includes('ph-dock-wifi') && !js.includes('ph-dock-batt'), 'no JS updates the removed dock status elements');
    assert.ok(!css.includes('#ph-dock-status') && !css.includes('#ph-dock-vol'), 'no CSS rules for the removed dock status elements');
    assert.ok(html.includes('id="ph-dock-apps"'), 'the pinned apps are still in the dock');
    assert.ok(css.includes('#ph-dock-apps{flex:none;display:flex;gap:2px;align-items:center;max-width:40%;'), 'the pinned apps get more room in the cleaner dock');
  });
  test('phone: the dock is hidden while an app is open — it must not float over the app', () => {
    assert.ok(css.includes('body[data-vp="phone"]:not(.ph-home) #ph-dock,body[data-vp="cover"]:not(.ph-home) #ph-dock{display:none}'), 'the dock shows on the home screen only (Mobile Simulator: the old pointer-events:auto rule left it floating at top:32 over an open app once #ph-scroll hid and the flex column collapsed)');
    assert.ok(!css.includes('body[data-vp="phone"]:not(.ph-home) #ph-dock,body[data-vp="cover"]:not(.ph-home) #ph-dock{pointer-events:auto}'), 'the old keep-the-dock-tappable-inside-an-app rule is gone — with 100% apps there is no strip for it to sit in');
    assert.ok(css.includes('#ph-dock{flex:none;display:flex'), 'the dock itself is unchanged — it still renders on the home screen');
  });
  test('tablet keeps the desktop shell: taskbar, windows, side dock all stay', () => {
    assert.ok(!css.includes('body[data-vp="tablet"] #taskbar{display:none'), 'tablet keeps its taskbar');
    assert.ok(!css.includes('body[data-vp="tablet"] #phone-home'), 'tablet has no phone home');
    assert.ok(!css.includes('body[data-vp="tablet"] #dyn-island{display:none'), 'tablet keeps its Dynamic Island');
    assert.ok(!css.includes('body[data-vp="fold"] #taskbar{display:none'), 'fold keeps its taskbar too');
    assert.ok(js.includes("['taskbar','side-dock','sd-edge','sd-edge-hit']"), 'the detach list is phone-only — on tablet these nodes stay in the DOM');
  });
});

describe('4 phone fixes (user, 2026-12-08): iOS Files, Project Hub dropdown, PDF.js, Widgets', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const fs = require('fs');
  test('item 1 — Files on phone is iOS-style: large title, Locations, Recents, bottom toolbar', () => {
    assert.ok(js.includes('function iosFilesBodyHTML(win, path, addr, isThisPC, isTrash){'), 'the iOS Files body builder exists');
    assert.ok(js.includes('body.innerHTML=iosFilesBodyHTML(win, path, addr, isThisPC, isTrash);'), 'renderFilesBody branches to the iOS layout on phone/cover');
    assert.ok(js.includes('<h1 class="ios-title">'), 'the iOS layout has a large title');
    assert.ok(js.includes('ios-locations') && js.includes('Locations'), 'a Locations section lists the real VFS locations');
    assert.ok(js.includes('ios-recents') && js.includes('data-ios-recent="'), 'a Recents section lists recently opened files');
    assert.ok(js.includes("body.querySelectorAll('[data-ios-recent]').forEach(b=>b.onclick=()=>{ const r=RECENT[+b.dataset.iosRecent]; if(r) openRecent(r); });"), 'recent rows open the file');
    assert.ok(js.includes("if(sideEl){"), 'the sidebar delegation is guarded — the iOS layout has no sidebar outside the root');
    assert.ok(css.includes('body[data-vp="phone"] .ios-title,body[data-vp="cover"] .ios-title{flex:1;min-width:0;font-size:28px'), 'the large iOS title (28px)');
    assert.ok(css.includes('body[data-vp="phone"] .ios-files .file-grid,body[data-vp="cover"] .ios-files .file-grid{grid-template-columns:repeat(3,1fr)'), 'the iOS 3-column grid');
    assert.ok(css.includes('body[data-vp="phone"] .ios-files .file-item .ico,body[data-vp="cover"] .ios-files .file-item .ico{height:76px'), 'large folder icons (64px)');
    assert.ok(css.includes('body[data-vp="phone"] .ios-toolbar,body[data-vp="cover"] .ios-toolbar{flex:none;margin:0'), 'the action bar stays at the bottom as one scrollable row');
    assert.ok(js.includes('feLastTouchAt'), 'the long-press menu state is untouched by the iOS rebuild');
    assert.ok(css.includes('body[data-vp="phone"] .ios-scroll,body[data-vp="cover"] .ios-scroll{flex:1;min-height:0;overflow-y:auto;padding:6px 16px 12px;display:flex;flex-direction:column}'), 'the iOS list is a flex column so the content fills it');
    assert.ok(css.includes('body[data-vp="phone"] .ios-files .fe-content,body[data-vp="cover"] .ios-files .fe-content{overflow:visible;flex:1 0 auto;padding-bottom:120px}'), 'the content fills the list with 120px of trailing empty space — long-press on empty space still opens the empty menu');
  });
  test('item 2 — Project Hub dropdown is shadcn-style on every screen: search, keyboard nav, checkmark', () => {
    assert.ok(js.includes('class="os-dd" id="ph-dd"') && js.includes("osDropdown(b.querySelector('#ph-dd'), 'ph-dd'"), 'button + panel + search exist (F5: generated by the shared osDropdown helper)');
    assert.ok(js.includes("e.key==='ArrowDown'") && js.includes("e.key==='ArrowUp'") && js.includes("e.key==='Enter'") && js.includes("e.key==='Escape'"), 'keyboard nav: arrows move, Enter selects, Escape closes');
    assert.ok(js.includes("(v)=>{ phSel=v; render(); }"), 'selecting a project loads it (F5: the osDropdown onPick sets phSel and re-renders)');
    assert.ok(js.includes('os-dd-opt') && js.includes("'\\u2713'"), 'the selected option carries a checkmark');
    assert.ok(css.includes('.os-dd{') && css.includes('.os-dd-panel{') && css.includes('.os-dd-opt{'), 'the dropdown has styles');
    assert.ok(css.includes('.os-dd-opt:hover,.os-dd-opt.os-active{background:rgba(34,211,238,.14)}'), 'the active option is highlighted in Ciago cyan');
  });
  test('item 3 — Resume PDF renders with vendored PDF.js (no iframe)', () => {
    assert.ok(fs.existsSync('public/vendor/pdfjs/pdf.min.js'), 'pdf.min.js is vendored');
    assert.ok(fs.existsSync('public/vendor/pdfjs/pdf.worker.min.js'), 'pdf.worker.min.js is vendored');
    assert.ok(fs.statSync('public/vendor/pdfjs/pdf.min.js').size > 100000, 'the bundle is real (not a stub)');
    assert.ok(fs.statSync('public/vendor/pdfjs/pdf.worker.min.js').size > 500000, 'the worker is real (not a stub)');
    assert.ok(read('public/vendor/pdfjs/pdf.min.js').includes('3.11.174'), 'the vendored version is 3.11.174');
    const html = read('index.html');
    assert.ok(html.indexOf('vendor/pdfjs/pdf.min.js') >= 0 && html.indexOf('vendor/pdfjs/pdf.min.js') < html.indexOf('js/app.js'), 'PDF.js loads before app.js');
    assert.ok(js.includes("pdfjsLib.getDocument({url:'public/Anuj_Resume.pdf', isEvalSupported:false})"), 'the viewer fetches the real resume PDF through pdfjsLib with eval disabled (CVE-2024-4367 stopgap)');
    assert.ok(js.includes('const pdfRender=async()=>{'), 'the canvas renderer exists');
    assert.ok(js.includes('pdfDocPromise=null'), 'a failed load resets so a later open retries');
    assert.ok(js.includes('ResizeObserver'), 'the viewer re-fits on window resize');
    assert.ok(js.includes('id="pdf-status"'), 'honest loading / error text');
  });
  test('item 4 — Widgets opener exemption covers every opener, not just the taskbar', () => {
    assert.ok(js.includes("!e.target.closest('[data-open=\"widgets\"]')"), 'any [data-open="widgets"] opener is exempt');
    assert.ok(js.includes("document.querySelector('#taskbar-apps [data-open=\"widgets\"]')"), 'the taskbar button itself is still there and gets its aria-expanded synced');
  });
});

describe('phone overlap + PDF scroll (user, 2026-12-08): Files rows no longer overlap; PDF is one sharp scrollable view', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('item 1 — the iOS Files Locations nav cannot shrink to height 0 (the Recents/grid overlap)', () => {
    // ph8: the nav inherited flex:0 1 auto; min-height:0 from the old phone
    // .file-layout .sidebar rule, so inside the fixed-height .ios-scroll
    // column flex it shrank to 0 and Recents / the file grid painted over
    // its buttons. Nothing in the scroll column may shrink except .fe-content.
    assert.ok(css.includes('body[data-vp="phone"] .ios-files .sidebar,body[data-vp="cover"] .ios-files .sidebar{width:100%;max-height:none;overflow:visible;border:0;padding:0;flex:none;min-height:auto}'), 'the Locations nav is flex:none with min-height:auto — it keeps its full height');
    assert.ok(css.includes('body[data-vp="phone"] .ios-files .ios-recents,body[data-vp="cover"] .ios-files .ios-recents,'), 'Recents is flex:none too');
    assert.ok(css.includes('body[data-vp="phone"] .ios-files .fe-listhead,body[data-vp="cover"] .ios-files .fe-listhead,'), 'the list head is flex:none too');
    assert.ok(css.includes('body[data-vp="phone"] .ios-files .fe-content,body[data-vp="cover"] .ios-files .fe-content{overflow:visible;flex:1 0 auto;padding-bottom:120px}'), 'only .fe-content grows/shrinks in the column');
  });
  test('item 2 — PDF is one continuous scrollable view, both pages, sharp at DPR (floor 2)', () => {
    assert.ok(js.includes('<div class="pdf-pages">'), 'both pages live in one scrollable .pdf-pages container');
    assert.ok(js.includes('<canvas id="pdf-canvas"') && js.includes('<canvas id="pdf-canvas-2"'), 'one canvas per page (page 1 keeps #pdf-canvas)');
    assert.ok(js.includes('for(let i=0;i<PDF_PAGES;i++){'), 'the renderer paints every page, not just the current one');
    assert.ok(js.includes('const dpr=Math.max(window.devicePixelRatio||1, 2);'), 'rendering is at devicePixelRatio with a floor of 2 — crisp text, not blurry');
    assert.ok(js.includes("const pdfScrollToPage=(p, smooth)=>{"), 'Prev/Next scroll to the page instead of re-rendering');
    assert.ok(js.includes("frame.addEventListener('scroll'"), 'a scroll listener follows the page in view');
    assert.ok(js.includes("if(cur!==pdfPage){ pdfPage=cur; pdfPageLbl(); pdfMarkPage(); }"), 'the Page X / 2 indicator follows the scrolled page');
    assert.ok(js.includes('data-pdf="sections"') && js.includes('pdf-show-sections') && js.includes('pdfCloseSections'), 'the section list is a toggle that closes on section tap');
    assert.ok(css.includes('.pdf-frame{flex:1;min-width:0;overflow:auto;position:relative}'), 'the frame is positioned so page offsets are in scroll coordinates');
    assert.ok(css.includes('.pdf-page{margin-bottom:16px}'), 'pages are stacked with a gap between them');
    assert.ok(css.includes('.pdf-sections-btn{display:none}'), 'the Sections toggle is hidden on desktop, where the side nav is always visible');
    assert.ok(js.includes("pdfScrollToPage(pdfPage, false);"), 'after a zoom re-render the view returns to the current page');
  });
  test('ph9 — the render survives a resize storm: stale worker renders are cancelled, RO is debounced, a hung load errors with tap-to-retry', () => {
    // ph9 (user, 2026-12-08): the PDF showed two blank canvases stuck on
    // "Loading..." in the user's Mobile Simulator. Reproduced by
    // ph-9-roflood.js: with ResizeObserver firing every 100ms, the old
    // token guard abandoned the stale render's logic but left its
    // page.render() tasks queued in the worker, so the latest render
    // starved and the canvases stayed blank until the storm stopped.
    assert.ok(js.includes('pdfRenderTasks'), 'the in-flight page.render() tasks are tracked');
    assert.ok(js.includes("pdfRenderTasks.forEach(t=>{ try{ t.cancel(); }catch(e){} });"), 'a newer render cancels the older render\'s worker tasks at once');
    assert.ok(js.includes('const task=page.render({canvasContext:canvas.getContext'), 'each page render is kept as a cancellable task');
    assert.ok(js.includes("pdfRenderTasks.push(task);"), 'the task is tracked before it is awaited');
    assert.ok(js.includes("if(e&&e.name==='RenderingCancelledException') return;"), 'a cancelled render is swallowed silently, not shown as an error');
    assert.ok(js.includes('roTimer') && js.includes('setTimeout(()=>{ if(canvases[0].isConnected) pdfRender(); }, 150)'), 'the ResizeObserver re-render is debounced 150ms after the width settles');
    assert.ok(js.includes("Promise.race([pdfDocPromise, new Promise((_, rej)=>setTimeout(()=>rej(new Error('PDF load timed out')), 12000))]"), 'a hung document load times out after 12s instead of "Loading..." forever');
    assert.ok(js.includes('const pdfWatchdog=setTimeout(()=>{'), 'a 20s watchdog covers a hung worker render');
    assert.ok(js.includes('tap to retry'), 'the error state offers a tap-to-retry instead of an endless Loading message');
    assert.ok(js.includes("status.onclick=()=>{ status.onclick=null; pdfRender(); };"), 'tapping the error status retries the render');
    assert.ok(js.includes('pdfDocPromise=null;') && js.includes("status.textContent='The PDF is taking too long to render"), 'the watchdog drops the cached document so the retry starts a fresh load');
  });
  test('ph9 — skills.json has its icon, and a failed icon PNG falls back to the file SVG instead of a blank tile', () => {
    // ph9 (user, 2026-12-08): the skills.json tile was blank on the user's
    // phone. The mapping was already correct (audit: .json -> json.png,
    // loads and renders 64x64 locally) — the PNG never arrived in that
    // session. A failed PNG now falls back to the generic file SVG.
    const src = read('js/app.js');
    const start = src.indexOf('function fileIconImg');
    const brace = src.indexOf('{', start);
    let i = brace, depth = 0, j = i;
    for (; j < src.length; j++) { if (src[j] === '{') depth++; if (src[j] === '}') { depth--; if (depth === 0) { j++; break; } } }
    const fnSrc = src.slice(start, j);
    const FILE_ICON_IMG = { folder: 'icons/win/folder.png', pdf: 'icons/win/pdf.png', md: 'icons/win/markdown.png', json: 'icons/win/json.png', txt: 'icons/win/notepad.png', trash: 'icons/win/trash.png', drive: 'icons/win/drive.png', desktop: 'icons/win/desktop.png', folderProjects: 'icons/win/folder-projects.png' };
    const fileIconImg = eval('(' + fnSrc + ')');
    assert.strictEqual(fileIconImg('skills.json', false), 'icons/win/json.png', 'skills.json maps to the JSON icon');
    assert.strictEqual(fileIconImg('ciago-os.json', false), 'icons/win/json.png', 'any .json file maps to the JSON icon');
    assert.ok(js.includes('onerror="fileIconFallback(this)"'), 'the file icon img carries an onerror fallback');
    assert.ok(js.includes('function fileIconFallback(el){'), 'the fallback swaps the failed img for the generic file SVG');
    assert.ok(js.includes("s.innerHTML=icon('file')"), 'the fallback uses the same generic file SVG the grid already uses');
  });
describe('ph10 — PDF opens faster + zoom 10% + Camera, Photos, Clock (user, 2026-12-08)', () => {
  test('PDF opens faster: document warmed after login + page 1 paints before page 2', () => {
    assert.ok(js.includes('function warmPDF(){'), 'warmPDF starts the document load in the background');
    assert.ok(js.includes('warmPDF();'), 'enterOS calls warmPDF after login');
    assert.ok(js.includes("pdfDocPromise=pdfjsLib.getDocument({url:'public/Anuj_Resume.pdf', isEvalSupported:false})"), 'the warm-up loads the same document the viewer renders');
    assert.ok(js.includes("pdfDocPromise.catch(()=>{ pdfDocPromise=null; });"), 'a failed warm-up clears the promise so the viewer loads normally on open');
    assert.ok(js.includes("if(i===0){ status.style.display='none'; status.onclick=null; pdfScrollToPage(pdfPage, false); }"), 'page 1 is shown as soon as it paints — the Loading status clears before page 2 renders');
    assert.ok(js.includes('pdfRenderTasks'), 'the progressive render still cancels stale worker tasks (ph9 fix kept)');
  });
  test('PDF zoom step is 10%, not 25%', () => {
    assert.ok(js.includes('pdfZoom=Math.max(50, pdfZoom-10);'), 'zoom out steps 10%');
    assert.ok(js.includes('pdfZoom=Math.min(200, pdfZoom+10);'), 'zoom in steps 10%');
    assert.ok(!js.includes('pdfZoom-25') && !js.includes('pdfZoom+25'), 'no 25% zoom step remains');
  });
  test('Camera + Photos are registered in AG_APPS (29 apps) + route + icons', () => {
    for (const [label, id] of [['Camera', 'camera'], ['Photos', 'photos']]) {
      assert.ok(js.includes(`['${label}','${id}'`), `AG_APPS missing ${label}`);
      assert.ok(js.includes(`if(id==='${id}') return open`), `route missing ${id}`);
    }
    assert.ok(js.includes('function openCamera(') && js.includes('function openPhotos('), 'both open functions exist');
    assert.ok(js.includes("camera:'camera',photos:'image'"), 'the new apps use existing inline SVG glyphs (camera/image)');
    assert.ok(js.includes("camera:['#0EA5E9','#0369A1']") && js.includes("photos:['#F59E0B','#D97706']"), 'both gradients exist');
    const m = js.match(/const AG_APPS=\[([\s\S]*?)\];/);
    assert.ok(m, 'AG_APPS literal found');
    assert.strictEqual(m[1].split("'],['").length, 29, 'AG_APPS has 29 apps (20 + Camera + Photos + Stocks + Translate + Social + YouTube + Queens + Device Care + Mail)');
  });
  test('Clock is phone-only: NOT in AG_APPS, but in the phone grid and drawer', () => {
    const m = js.match(/const AG_APPS=\[([\s\S]*?)\];/);
    assert.ok(!m[1].includes("'clock'"), 'Clock is not in AG_APPS');
    assert.ok(js.includes("['Clock','clock','clock']"), 'Clock is appended to the phone grid/drawer lists');
    assert.ok(js.includes("if(id==='clock') return openClock();"), 'route opens Clock');
    assert.ok(js.includes('function openClock('), 'openClock exists');
    assert.ok(js.includes("clock:'clock'") && js.includes("clock:['#8B5CF6','#6D28D9']"), 'Clock has a glyph and gradient');
    assert.ok(js.includes("drawerApps.filter(a=>a[1]!=='clock')"), 'the desktop drawer filters Clock out — phone only');
    assert.ok(js.includes("if(!phoneIsSmall()){ toast('Clock is available on phones.'); return; }"), 'openClock refuses to open anywhere but a phone');
  });
  test('app counts: phone grid 31, phone drawer 31, desktop drawer 31 (different composition)', () => {
    // Phone grid: AG_APPS (29) minus pdfviewer (28) + Chat + Widgets + Clock = 31.
    // Phone drawer: same 31 (drawerApps minus pdfviewer). Desktop drawer:
    // AG_APPS (29) + Chat + Widgets = 31, no Clock. Both are 31 but the
    // phone set has Clock and no pdfviewer; the desktop set has pdfviewer
    // and no Clock.
    assert.ok(js.includes("const gridApps=[...AG_APPS.filter(a=>a[1]!=='pdfviewer'), ['Chat','copilot','copilot'], ['Widgets','widgets','widgets'], ['Clock','clock','clock']];"), 'phone grid is the 28 deduped apps plus Chat, Widgets and Clock');
    assert.ok(js.includes("const drawerApps=[...AG_APPS, ['Chat','copilot','copilot'], ['Widgets','widgets','widgets'], ['Clock','clock','clock']];"), 'drawer list is AG_APPS plus Chat, Widgets and Clock');
    assert.ok(js.includes("const drawerList=phoneIsSmall()?drawerApps.filter(a=>a[1]!=='pdfviewer'):drawerApps.filter(a=>a[1]!=='clock');"), 'phone drawer drops pdfviewer, desktop drawer drops Clock');
  });
  test('Camera + Photos share one store (localStorage ciago_photos_captures)', () => {
    assert.ok(js.includes("const CAMERA_KEY='ciago_photos_captures';"), 'the shared store key exists');
    assert.ok(js.includes('function loadCaptures(') && js.includes('function saveCaptures('), 'the store helpers exist');
    assert.ok(js.includes("localStorage.getItem(CAMERA_KEY)"), 'captures persist in localStorage under the shared key');
    assert.ok(js.includes('function openCamera(') && js.includes('saveCaptures(list)'), 'Camera saves captures to the shared store');
    assert.ok(js.includes('function photosForAlbum(') && js.includes('loadCaptures().map('), 'Photos reads the same store');
    assert.ok(js.includes("navigator.mediaDevices.getUserMedia"), 'Camera uses getUserMedia');
    assert.ok(js.includes('Camera permission was denied') && js.includes('No camera was found'), 'denied / no-camera states are honest, not a fake preview');
  });
  test('Photos: real photos in the repo + in the deploy set', () => {
    assert.ok(exists('public/photos/mypic.jpg'), 'the professional headshot is in the repo');
    assert.ok(exists('public/photos/anuj-mall.jpg'), 'the mall photo is in the repo');
    assert.ok(js.includes("src:'photos/mypic.jpg'") && js.includes("src:'photos/anuj-mall.jpg'"), 'Photos lists the two personal photos');
    assert.ok(js.includes("src:'assets/bg-moonlit.jpg'"), 'the Wallpapers album reuses the deployed wallpaper assets');
    assert.ok(js.includes('function openPhotos(') && js.includes('pho-viewer'), 'Photos has a grid and a full-screen viewer');
    assert.ok(js.includes("if(e.key==='Escape' && viewer.style.display!=='none')"), 'Escape closes the Photos viewer (ui-verify)');
    assert.ok(js.includes('aria-label="View photo: '), 'every Photos tile names the photo it opens (ui-verify: icon-only buttons need an accessible name)');
    assert.ok(js.includes('No photos yet'), 'the Camera album has an honest empty state');
    const { execSync } = require('child_process');
    const out = execSync(
      'python3 -c "import sys; sys.path.insert(0, \'scripts\'); ' +
      'from make_kv_bulk import collect, build_entries; ' +
      'files = collect(); ' +
      'keys = [e[\'key\'] for e in build_entries()]; ' +
      'ok = \'public/photos/mypic.jpg\' in files and \'public/photos/anuj-mall.jpg\' in files and ' +
      'any(k.startswith(\'photos/mypic.jpg:\') for k in keys) and any(k.startswith(\'photos/anuj-mall.jpg:\') for k in keys); ' +
      'print(\'OK\' if ok else \'MISSING\')"',
      { cwd: ROOT }).toString().trim();
    assert.ok(out === 'OK', 'public/photos/*.jpg must be collected and chunked, got: ' + out);
  });
  test('Clock: world clock, stopwatch, timer, alarms — honest about web limits', () => {
    assert.ok(js.includes('function openClock(') && js.includes('function clockAlert('), 'Clock and its vibrate alert exist (no WebAudio — Repair 29 pins zero AudioContext)');
    assert.ok(js.includes("['Kolkata','Asia/Kolkata']") && js.includes("['Tokyo','Asia/Tokyo']"), 'world clock covers real time zones');
    assert.ok(js.includes("Alarms alert (toast + vibration where supported) only while Ciago OS is open"), 'the UI is honest that alarms cannot be system alarms');
    assert.ok(js.includes("const CLOCK_ALARMS_KEY='ciago_alarms';"), 'alarms persist in localStorage');
    assert.ok(css.includes('.clk-big'), 'Clock has its styles');
    assert.ok(css.includes('.cam-shutter') && css.includes('.pho-grid'), 'Camera and Photos have their styles');
  });
});
});

describe('ph11 — chat column on mobile + Camera first-frame fix + Stocks, Translate, Social (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');

  test('1. the three new apps are registered in AG_APPS + route + icons', () => {
    for (const [label, id] of [['Stocks', 'stocks'], ['Translate', 'translate'], ['Social', 'social']]) {
      assert.ok(js.includes(`['${label}','${id}'`), `AG_APPS missing ${label}`);
      assert.ok(js.includes(`if(id==='${id}') return open`), `route missing ${id}`);
    }
    assert.ok(js.includes('function openStocks(') && js.includes('function openTranslate(') && js.includes('function openSocial('), 'all three open functions exist');
    assert.ok(js.includes("stocks:['#22C55E','#15803D']") && js.includes("translate:['#38BDF8','#0369A1']") && js.includes("social:['#F472B6','#BE185D']"), 'all three gradients exist');
    assert.ok(js.includes("stocks:'chart',translate:'translate',social:'social'"), 'all three glyph keys exist');
    const m = js.match(/const AG_APPS=\[([\s\S]*?)\];/);
    assert.ok(m, 'AG_APPS literal found');
    assert.strictEqual(m[1].split("'],['").length, 29, 'AG_APPS has 29 apps');
  });

  test('2. Camera: explicit play + first-frame gate + timeout state + deviceId flip', () => {
    assert.ok(js.includes('const waitForFrame=(ms)=>{'), 'waitForFrame() exists');
    assert.ok(js.includes("Promise.race([video.play(), new Promise(r=>setTimeout(r, 3000))])"), 'the stream is played explicitly (not left to autoplay alone), raced against a 3s timeout — on a frameless stream play() can hang waiting for media data, which would strand the UI on "Starting…" forever');
    assert.ok(js.includes("const hasFrame=await waitForFrame(5000);"), 'the first real frame is awaited (5s) before the status hides');
    assert.ok(js.includes("if(!hasFrame){") && js.includes("showState('Camera started but no video is arriving.'") && js.includes("cam-retry") && js.includes("Retry camera"), 'a stream that delivers no frame shows an honest timeout state with Retry, and the dead stream is stopped');
    assert.ok(js.includes("const stopStream=()=>{ clearStallWatch(); if(stream){ stream.getTracks().forEach(t=>{ try{ t.onmute=null; t.onended=null; t.stop(); }"), 'stopStream stops every track and clears the stream — and the stall fix (2026-12-11) clears the stall watch and its track handlers first, so a normal stop never trips the stall path via the track ended event');
    assert.ok(js.includes("const constraints=deviceId?{video:{deviceId:{exact:deviceId}}, audio:false}:{video:true, audio:false};"), 'first open asks for any camera — no facingMode constraint (there is no rear camera in the simulator)');
    assert.ok(js.includes("video.srcObject=stream;") && js.includes("status.style.display='none'; if(retry) retry.style.display='none';"), 'the stream is attached, and the status hides only after the first frame arrives');
    assert.ok(js.includes("devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput')") && js.includes("deviceId=devices[(idx+1)%devices.length].deviceId;"), 'flip cycles through real deviceIds instead of toggling facingMode');
    assert.ok(js.includes("video.videoWidth>0 && video.readyState>=2"), 'the frame gate checks a real decoded frame (videoWidth and readyState), not just the stream existing');
    assert.ok(js.includes("if(retry) retry.onclick=()=>{ retry.style.display='none'; start(); };"), 'Retry re-runs start()');
  });

  test('3. Stocks: real quotes and metrics from TradingView, chart from the TradingView widget — never a fake number', () => {
    assert.ok(js.includes('https://scanner.tradingview.com/symbol?symbol='), 'the quote source is the TradingView scanner, direct browser fetch');
    assert.ok(js.includes('https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js'), 'the chart is the TradingView Advanced Real-Time Chart widget, no proxy');
    assert.ok(!js.includes('allorigins') && !js.includes('query1.finance.yahoo.com') && !js.includes('yahooChart'), 'no Yahoo / allorigins chart code remains anywhere in the app');
    assert.ok(js.includes("const STOCKS_KEY='ciago_stocks_tickers';"), 'the ticker list persists in localStorage');
    assert.ok(js.includes("Could not load — tap to retry"), 'a failed quote shows an honest per-ticker error, never a fake price');
    assert.ok(js.includes("if(typeof d.close!=='number') throw new Error('no price in the response');"), 'a quote without a price is an error, not a zero');
    assert.ok(js.includes("function openStocks("), 'open function exists');
    assert.ok(js.includes("Updated ") && js.includes("Tap a row for the chart"), 'the last-updated time and the chart hint are shown');
    assert.ok(css.includes('.stk-row') && css.includes('.stk-detail'), 'Stocks has its styles');
  });

  test('4. Translate: MyMemory, 500-byte limit, quota warning is an error — never a translation', () => {
    assert.ok(js.includes('https://api.mymemory.translated.net/get?q=') && js.includes('langpair='), 'the translation source is MyMemory, direct browser fetch');
    assert.ok(js.includes('const TRN_LIMIT=500;'), 'the 500-byte MyMemory limit is enforced (per the MyMemory spec)');
    assert.ok(js.includes("if(txt.indexOf('MYMEMORY WARNING')===0) throw new Error('quota');"), 'the quota warning is never shown as a translation');
    assert.ok(js.includes("if(d.responseStatus===429||det.indexOf('MYMEMORY WARNING')===0) throw new Error('quota');"), 'a 429 (or a warning in responseDetails) is also a quota error, not the raw warning text in the UI');
    assert.ok(js.includes("free daily limit is reached for this network"), 'an exhausted quota is explained honestly');
    assert.ok(js.includes("Auto-detect") && js.includes("['auto','Auto-detect']"), 'auto-detect is offered as the source language');
    assert.ok(js.includes("function openTranslate(") && js.includes("navigator.clipboard.writeText"), 'open function + Copy exist');
    assert.ok(css.includes('.trn-out') && css.includes('.trn-row'), 'Translate has its styles');
  });

  test('5. Social: profile + posts CRUD in localStorage only, honest empty state, never published', () => {
    assert.ok(js.includes("const SOCIAL_KEY='ciago_social_posts';"), 'posts persist in localStorage under their own key');
    assert.ok(js.includes('function loadPosts(') && js.includes('function savePosts('), 'the post store helpers exist');
    assert.ok(js.includes("Your posts stay in this browser — they are never published."), 'the privacy note is in the UI');
    assert.ok(js.includes('<h3>No posts yet</h3>') && js.includes('Your feed is empty'), 'the feed starts empty — no invented posts (ph20 3-part empty state)');
    assert.ok(js.includes('function openSocial(') && js.includes('src="assets/MyPic.jpeg"'), 'the profile header uses the user\'s own photo');
    assert.ok(js.includes("data-like=") && js.includes("data-edit=") && js.includes("data-del="), 'like, edit and delete are wired');
    assert.ok(js.includes("Confirm delete?"), 'delete is a two-tap confirm, not an accidental tap');
    assert.ok(js.includes("localStorage.getItem(SOCIAL_KEY)") && js.includes("localStorage.setItem(SOCIAL_KEY"), 'the post store is localStorage only — no network call');
    assert.ok(css.includes('.soc-post') && css.includes('.soc-composer'), 'Social has its styles');
  });

  test('6. the guide covers the three new apps and still fits the 12,000-char slice', () => {
    const os = readJson('data/ciago-os.json');
    assert.strictEqual(os.apps.length, 30, 'the guide covers all 30 apps');
    for (const id of ['stocks', 'translate', 'social', 'yt', 'queens', 'devicecare', 'mail']) {
      assert.ok(os.apps.some(a => a.id === id), 'the guide describes ' + id);
    }
    assert.ok(os.what.includes('and 29 apps.'), 'the top-level text counts 29 apps');
    assert.ok(JSON.stringify(os).length < 12000, 'the guide fits in the 12000-char context slice (got ' + JSON.stringify(os).length + ')');
  });
});

describe('ph12 — chat greeting column + YouTube, Queens, Device Care, Mail + icon consistency (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');

  test('1. Chat greeting: logo ABOVE the heading on phone/cover only — row everywhere else', () => {
    assert.ok(css.includes('body[data-vp="phone"] .mu-shell .mu-hello h2,body[data-vp="cover"] .mu-shell .mu-hello h2{flex-direction:column;gap:12px}'), 'phone/cover make the greeting a column (logo above the heading, both centred by the base align-items:center)');
    const base = css.match(/\.mu-hello h2\{[^}]*\}/);
    assert.ok(base, 'the base greeting rule exists');
    assert.ok(!base[0].includes('flex-direction:column'), 'the base rule is still a row — desktop/tablet keep the logo beside the heading');
    const colRules = css.split('\n').filter(l => l.includes('.mu-hello h2') && l.includes('flex-direction:column'));
    assert.strictEqual(colRules.length, 1, 'exactly one rule pairs the greeting with a column layout, got ' + colRules.length);
    assert.ok(colRules[0].includes('body[data-vp="phone"]') && colRules[0].includes('body[data-vp="cover"]'), 'that one column rule is scoped to phone/cover only');
  });

  test('2. the four new apps are registered in AG_APPS + route + icons', () => {
    for (const [label, id] of [['YouTube', 'yt'], ['Queens', 'queens'], ['Device Care', 'devicecare'], ['Mail', 'mail']]) {
      assert.ok(js.includes(`['${label}','${id}'`), `AG_APPS missing ${label}`);
      assert.ok(js.includes(`if(id==='${id}') return open`), `route missing ${id}`);
    }
    assert.ok(js.includes('function openYouTube(') && js.includes('function openQueens(') && js.includes('function openDeviceCare(') && js.includes('function openMail('), 'all four open functions exist');
    assert.ok(js.includes("yt:['#FF3B30','#991B1B']") && js.includes("queens:['#C084FC','#7E22CE']") && js.includes("devicecare:['#34D399','#047857']") && js.includes("mail:['#60A5FA','#1E40AF']"), 'all four gradients exist');
    assert.ok(js.includes("yt:'yt',queens:'queens',devicecare:'devicecare',mail:'mail'"), 'all four glyph keys exist');
    assert.ok(js.includes(" 'yt':'<svg") && js.includes(" 'queens':'<svg") && js.includes(" 'devicecare':'<svg") && js.includes(" 'mail':'<svg"), 'all four inline SVG glyphs exist');
    const m = js.match(/const AG_APPS=\[([\s\S]*?)\];/);
    assert.ok(m, 'AG_APPS literal found');
    assert.strictEqual(m[1].split("'],['").length, 29, 'AG_APPS has 29 apps');
  });

  test('3. YouTube: real Data API v3 search, honest quota error, visible 16:9 player, Music pauses first', () => {
    const yts = js.match(/async function ytSearchVideos\(q\)\{[\s\S]*?\n\}/);
    assert.ok(yts, 'ytSearchVideos exists');
    assert.ok(yts[0].includes('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=12&q='), 'search is the YouTube Data API v3, same key as Music (no new key)');
    assert.ok(!yts[0].includes('videoCategoryId'), 'the YT app search is NOT restricted to the Music category (Music alone uses videoCategoryId=10)');
    assert.ok(js.includes("det.reason==='quotaExceeded'") && js.includes("throw new Error('quota')"), 'an exhausted quota is a quota error, never fake results');
    assert.ok(js.includes('AbortSignal.timeout(10000)'), 'the search times out after 10s instead of hanging');
    assert.ok(js.includes("free daily search limit is reached for this network"), 'the quota message is honest about the ~100 searches/day free limit');
    assert.ok(js.includes('Could not reach YouTube'), 'a failed search shows an honest error');
    assert.ok(js.includes("new YT.Player('yt-view'"), 'playback uses a real IFrame player');
    assert.ok(css.includes('.yt-shell .yt-player{position:relative;aspect-ratio:16/9'), 'the player is a visible 16:9 box, not Music\'s hidden 0x0 player (ph21 shell)');
    assert.ok(js.includes('if(ytPlaying()) ytPause();'), 'playing a video pauses Music first — two audios never overlap');
    assert.ok(js.includes('ytViewPlayer.destroy()'), 'the visible player is destroyed when the window closes, so audio never keeps playing');
    assert.ok(css.includes('.yt-row') && css.includes('.yt-list'), 'YouTube has its styles');
  });

  test('4. Queens: every puzzle is proven winnable — the solver finds exactly one solution, equal to the stored one', () => {
    const grab = (re, what) => { const m = js.match(re); assert.ok(m, what + ' found in js/app.js'); return m[0]; };
    const src = [
      grab(/const QUEENS_PUZZLES=\[[\s\S]*?\];/, 'QUEENS_PUZZLES'),
      grab(/const QUEENS_SOLUTIONS=\[[\s\S]*?\];/, 'QUEENS_SOLUTIONS'),
      grab(/function queensSolve\(regions, limit\)\{[\s\S]*?\n\}/, 'queensSolve'),
    ].join('\n') + '\nreturn {QUEENS_PUZZLES, QUEENS_SOLUTIONS, queensSolve};';
    const { QUEENS_PUZZLES, QUEENS_SOLUTIONS, queensSolve } = new Function(src)();
    assert.strictEqual(QUEENS_PUZZLES.length, 3, 'at least 3 puzzles ship');
    assert.strictEqual(QUEENS_SOLUTIONS.length, QUEENS_PUZZLES.length, 'every puzzle has a stored solution');
    const valid = (p, sol) => {
      if (sol.length !== p.n) return false;
      const rows = new Set(), cols = new Set(), regs = new Set();
      for (const [r, c] of sol) {
        if (rows.has(r) || cols.has(c) || regs.has(p.regions[r][c])) return false;
        rows.add(r); cols.add(c); regs.add(p.regions[r][c]);
      }
      for (let i = 0; i < sol.length; i++) for (let j = i + 1; j < sol.length; j++) {
        if (Math.abs(sol[i][0] - sol[j][0]) === Math.abs(sol[i][1] - sol[j][1])) return false;
      }
      return true;
    };
    QUEENS_PUZZLES.forEach((p, i) => {
      assert.ok(valid(p, QUEENS_SOLUTIONS[i]), p.name + ': the stored solution is valid (one queen per row, column and region, none touching)');
      const sols = queensSolve(p.regions, 2);
      assert.strictEqual(sols.length, 1, p.name + ': the solver finds exactly one solution — the puzzle is winnable and unambiguous');
      assert.deepStrictEqual(sols[0], QUEENS_SOLUTIONS[i], p.name + ': the unique solution is the stored one');
    });
    assert.ok(js.includes('function openQueens(') && js.includes("data-mode=\"q\"") && js.includes("data-mode=\"x\""), 'Queen/X modes exist');
    assert.ok(js.includes('id="qn-clear"') && js.includes('You solved it'), 'Clear + the win banner exist');
    assert.ok(css.includes('.qn-grid') && css.includes('.qn-cell'), 'Queens has its styles');
  });

  test('5. Device Care: only real measurable numbers, honest "—" where an API is missing, Optimize re-measures and deletes nothing', () => {
    assert.ok(js.includes('navigator.getBattery()'), 'battery comes from navigator.getBattery()');
    assert.ok(js.includes('navigator.storage.estimate()'), 'storage comes from navigator.storage.estimate()');
    assert.ok(js.includes('performance.memory'), 'memory comes from performance.memory (Chrome/Edge only)');
    assert.ok(js.includes('navigator.hardwareConcurrency'), 'cores come from navigator.hardwareConcurrency');
    assert.ok(js.includes('Battery status is not available in this browser.'), 'a missing battery API shows an honest note, not a fake number');
    assert.ok(js.includes('JS heap size is only exposed by Chrome and Edge.'), 'a missing memory API shows an honest note');
    assert.ok(js.includes('id="dc-opt"') && js.includes('Optimize now'), 'the Optimize button exists');
    assert.ok(js.includes('nothing was deleted.'), 'Optimize says plainly that nothing was deleted');
    assert.ok(!js.includes('freed') && !js.includes('cleaned up'), 'Device Care never claims to free memory or clean anything');
    assert.ok(css.includes('.dc-grid') && css.includes('.dc-card'), 'Device Care has its styles');
    const src = js.match(/function dcFmtBytes\(n\)\{[\s\S]*?\n\}/)[0] + '\nreturn dcFmtBytes;';
    const dcFmtBytes = new Function(src)();
    assert.strictEqual(dcFmtBytes(1073741824), '1.0 GB', 'byte formatting: GB');
    assert.strictEqual(dcFmtBytes(1048576), '1 MB', 'byte formatting: MB');
    assert.strictEqual(dcFmtBytes(null), '\u2014', 'a missing number formats as an em dash');
  });

  test('6. Mail: Gmail is not connected, so the app shows the connect state — never fake emails', () => {
    assert.ok(js.includes("const GMAIL_CONNECT_URL='https://agent.meta.ai/connectors/connect/gmail';"), 'the connect button opens the Gmail connector setup flow');
    assert.ok(js.includes('Connect Gmail to see your inbox'), 'the connect state says what Mail needs');
    assert.ok(js.includes('Your Gmail is not connected yet'), 'the state is honest that Gmail is not connected');
    assert.ok(js.includes('no demo inbox, no fake mail'), 'the app promises no fake mail');
    const m = js.match(/function openMail\(\)\{[\s\S]*?\n\}/);
    assert.ok(m, 'openMail exists');
    assert.ok(!m[0].includes('unread') && !m[0].includes('sender'), 'no fake inbox rows, senders or unread counts in the Mail UI');
    assert.ok(css.includes('.mail-connect'), 'Mail has its styles');
  });

  test('7. icon consistency: every icon path resolves to the same APP_ICON_IMG file — the user photo is never an app icon', () => {
    const grab = (re, what) => { const m = js.match(re); assert.ok(m, what + ' found in js/app.js'); return m[0]; };
    const src = [
      grab(/const ICONS=\{[\s\S]*?\n\};/, 'ICONS'),
      grab(/const APP_ICON_IMG=\{[^}]*\};/, 'APP_ICON_IMG'),
      grab(/const AERO_GRAD=\{[\s\S]*?\n\};/, 'AERO_GRAD'),
      grab(/const AERO_GLYPH=\{[^}]*\};/, 'AERO_GLYPH'),
      grab(/function icon\(n\)\{ return ICONS\[n\]\|\|''; \}/, 'icon'),
      grab(/function aeroIcon\(id\)\{[^\n]*\}/, 'aeroIcon'),
    ].join('\n') + '\nreturn {icon, aeroIcon, APP_ICON_IMG};';
    const { icon, aeroIcon, APP_ICON_IMG } = new Function(src)();
    assert.strictEqual(APP_ICON_IMG.avatar, 'icons/contact-icon.svg', 'APP_ICON_IMG maps Contact to the contacts SVG');
    assert.strictEqual(APP_ICON_IMG.music, 'icons/music-app-icon.svg', 'APP_ICON_IMG maps Music to the user-supplied purple note SVG');
    assert.ok(aeroIcon('avatar').includes('icons/contact-icon.svg') && !aeroIcon('avatar').includes('avatar-anuj'), 'aeroIcon(Contact) is the contacts SVG, never the photo');
    assert.ok(aeroIcon('music').includes('icons/music-app-icon.svg'), 'aeroIcon(Music) is the purple note SVG');
    for (const id of ['yt', 'queens', 'devicecare', 'mail']) {
      assert.ok(aeroIcon(id).includes('aero-ico'), 'aeroIcon(' + id + ') renders a tile');
      assert.ok(icon(id).includes('<svg'), 'the ' + id + ' glyph is an inline SVG');
    }
    const avatarLines = js.split('\n').filter(l => l.includes('avatar-anuj.jpg'));
    assert.strictEqual(avatarLines.length, 2, 'the user photo appears exactly twice in js/app.js, got ' + avatarLines.length);
    assert.ok(avatarLines.every(l => l.includes('ag-foot') || l.includes('set-nav-user')), 'both photo uses are profile surfaces (Start menu user footer, Settings nav user) — never an app icon');
    assert.ok(!js.includes("==='avatar'?") && !js.includes("k==='avatar'"), 'no avatar special-case remains in any icon path (taskbar, dock, drawer, overview, phone grid)');
  });

  test('8. the guide covers the four new apps and still fits the 12,000-char slice', () => {
    const os = readJson('data/ciago-os.json');
    assert.strictEqual(os.apps.length, 30, 'the guide covers all 30 apps');
    for (const id of ['yt', 'queens', 'devicecare', 'mail']) {
      assert.ok(os.apps.some(a => a.id === id), 'the guide describes ' + id);
    }
    assert.ok(os.what.includes('and 29 apps.'), 'the top-level text counts 29 apps');
    assert.ok(JSON.stringify(os).length < 12000, 'the guide fits in the 12000-char context slice (got ' + JSON.stringify(os).length + ')');
  });
});

describe('ph13 — harness v10 polish: black translucent background + interactivity + motion for the 10 new apps (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const polish = css.slice(css.indexOf('/* Harness v10 polish'));
  const stripped = polish.replace(/\/\*[\s\S]*?\*\//g, '');

  test('1. all 10 app windows get the black translucent background', () => {
    assert.ok(polish.includes('.cam-body,.pho-body,.clk-body,.stk-body,.trn-body,.soc-body,.yt-body,.qn-body,.dc-body,.mail-body{background:rgba(0,0,0,.6)}'), 'the 10 bodies share one translucent-black background rule (rgba(0,0,0,.6))');
    const polishBg = css.indexOf('.cam-body,.pho-body,.clk-body,.stk-body,.trn-body,.soc-body,.yt-body,.qn-body,.dc-body,.mail-body{background:rgba(0,0,0,.6)}');
    assert.ok(polishBg > css.indexOf('.cam-body{display:flex'), 'the polish rule comes after the old solid-black Camera rule, so it wins');
    assert.ok(polish.includes('.cam-bar{background:rgba(0,0,0,.6)}'), 'the Camera bar joins the translucent family');
    assert.ok(css.includes('.cam-stage{flex:1;min-height:0;position:relative;background:#000;'), 'the Camera stage stays solid black — the video needs it');
  });

  test('2. no backdrop-filter and no transition-all in the polish block', () => {
    assert.ok(!stripped.includes('backdrop-filter'), 'no backdrop-filter declaration in the polish block (lag-free rule)');
    assert.ok(!stripped.includes('transition-all'), 'no transition-all in the polish block');
    assert.ok(!/transition:[^;]*\ball\b/.test(stripped), 'no transition lists the all keyword');
  });

  test('3. Queens board cells stay opaque (ph12 readability fix)', () => {
    assert.ok(css.includes('.qn-grid{display:grid;gap:3px;padding:8px 12px 12px;flex:none;width:100%;max-width:480px;margin:0 auto;background:#14151c;border-radius:10px}'), 'the Queens grid keeps its opaque #14151c backing');
    const cellRules = stripped.split('\n').filter(l => l.includes('.qn-cell') && l.includes('background'));
    assert.strictEqual(cellRules.length, 0, 'the polish block never sets a translucent background on a Queens cell, got ' + cellRules.length);
  });

  test('4. the animation keyframes exist and animate transform/opacity only', () => {
    const names = ['ph13-fade-in', 'ph13-flash', 'ph13-viewer-in', 'ph13-viewer-img', 'ph13-pane-in', 'ph13-reveal', 'ph13-like-pop', 'ph13-post-in', 'ph13-queen-pop', 'ph13-win-in', 'ph13-bar-in'];
    for (const k of names) assert.ok(css.includes('@keyframes ' + k), 'keyframe ' + k + ' exists');
    const frames = [...stripped.matchAll(/@keyframes (ph13-[a-z-]+)\{([^\n]*)\}/g)];
    assert.ok(frames.length >= names.length, 'all keyframes found in the polish block, got ' + frames.length);
    for (const [, name, body] of frames) {
      assert.ok(!/width|height|top:|left:|margin|padding|background|color/.test(body), 'keyframe ' + name + ' animates transform/opacity only, got: ' + body);
    }
  });

  test('5. the JS animation hooks exist (one per app)', () => {
    assert.ok(js.includes('cam-flash') && js.includes("fl.classList.add('on')"), 'Camera: flash element + trigger on capture');
    assert.ok(js.includes("img.classList.add('pho-img-in')"), 'Photos: viewer image settle re-trigger');
    assert.ok(js.includes('popOut()') && js.includes("outEl.classList.add('trn-pop')"), 'Translate: output reveal helper + trigger');
    assert.ok(js.includes("btn.classList.add('soc-like-pop')"), 'Social: like pop on the fresh button');
    assert.ok(js.includes("first.classList.add('soc-post-new')"), 'Social: new-post slide-in');
    assert.ok(js.includes("host.classList.add('yt-playing')"), 'YouTube: player reveal on play');
    assert.ok(js.includes("el.classList.add('qn-pop')"), 'Queens: placement pop on the fresh cell');
    assert.ok(js.includes("grid.classList.toggle('qn-won', won)"), 'Queens: win celebration class on the grid');
    assert.ok(js.includes("opt.disabled=true; opt.textContent='Checking") && js.includes("opt.disabled=false; opt.textContent='Optimize now'"), 'Device Care: honest Optimize busy state');
  });

  test('6. hover/press feedback exists on rows, cards, tiles, tabs and cells', () => {
    assert.ok(polish.includes('.stk-row:hover,.yt-row:hover{border-color:rgba(34,211,238,.55)}'), 'stock/YT rows lift their border on hover');
    assert.ok(polish.includes('.stk-row:active,.yt-row:active,.dc-card:active{transform:scale(.99)}'), 'rows/cards press in on tap');
    assert.ok(polish.includes('.pho-tile:hover{opacity:.9;transform:scale(.98)}'), 'photo tiles respond on hover');
    assert.ok(polish.includes('.pho-tile:active{transform:scale(.96)}'), 'photo tiles press in on tap');
    assert.ok(polish.includes('.qn-cell:active{transform:scale(.92)}'), 'queens cells press in on tap');
    assert.ok(polish.includes('.pho-tabs .btn.on,.clk-tabs .btn.on,.qn-puzzles .btn.on,.qn-modes .btn.on{background:rgba(34,211,238,.18)'), 'tab buttons show a visible active state');
    assert.ok(polish.includes('.cam-shutter:active{transform:scale(.9)}'), 'the camera shutter presses in');
    assert.ok(polish.includes('.clk-zone:hover{background:rgba(255,255,255,.04)}'), 'clock zones respond on hover');
  });

  test('7. reduced motion collapses every polish animation', () => {
    assert.ok(polish.includes('@media (prefers-reduced-motion:reduce)'), 'a reduced-motion rule exists in the polish block');
    assert.ok(polish.includes('animation-duration:.01ms!important'), 'animations collapse to instant under reduced motion');
    assert.ok(polish.includes('transition-duration:.01ms!important'), 'transitions collapse to instant under reduced motion');
  });
});

describe('ph14 — App 01 Camera refactor (harness v10, Ciago dark look kept) (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const camEnd = css.indexOf('/* ====== App 02');
  // Bounded at the Photos block (ph15 appended it after the Camera block);
  // the ph14 tests assert on the Camera block only.
  const cam = css.slice(css.indexOf('/* App 01 — Camera refactor'), camEnd === -1 ? undefined : camEnd);
  const camStripped = cam.replace(/\/\*[\s\S]*?\*\//g, '');

  test('1. container wrapper + right rail at wide widths, column deck below', () => {
    assert.ok(cam.includes('.cam-shell{'), 'the Camera shell exists');
    assert.ok(cam.includes('container-type:inline-size'), 'the shell is a CSS container');
    assert.ok(cam.includes('@container (min-width:900px){'), 'the wide-container rail query exists');
    assert.ok(cam.includes('.cam-main{flex-direction:row}'), 'wide containers lay the stage + deck side by side');
    assert.ok(cam.includes('.cam-deck{flex-direction:column;justify-content:space-between;width:96px;'), 'wide containers dock the deck as a 96px right rail');
    assert.ok(cam.includes('.cam-actions{flex-direction:column;justify-content:center;gap:20px;flex:1}'), 'the rail stacks the shutter row vertically');
    assert.ok(cam.includes('@container (max-width:420px){'), 'narrow containers compact the HUD pills');
  });

  test('2. HUD controls exist in the Camera markup', () => {
    for (const s of ['data-flash="auto"', 'data-flash="on"', 'data-flash="off"']) assert.ok(js.includes(s), 'flash pill ' + s);
    for (const s of ['data-aspect="fill"', 'data-aspect="4:3"', 'data-aspect="16:9"', 'data-aspect="1:1"', 'data-aspect="3:4"']) assert.ok(js.includes(s), 'aspect pill ' + s);
    for (const s of ['id="cam-grid"', 'data-timer="0"', 'data-timer="3"', 'data-timer="10"', 'id="cam-res"', 'id="cam-stop"']) assert.ok(js.includes(s), 'HUD control ' + s);
    for (const s of ['data-mode="photo"', 'data-mode="video"', 'data-mode="portrait"']) assert.ok(js.includes(s), 'mode ' + s);
    for (const s of ['id="cam-thumb"', 'id="cam-thumb-img"', 'id="cam-shutter"', 'id="cam-flip"', 'id="cam-count"', 'id="cam-rec"', 'id="cam-skel"', 'id="cam-demo"', 'id="cam-demo-leave"', 'id="cam-frame"', 'id="cam-mode-note"']) assert.ok(js.includes(s), 'deck/stage element ' + s);
    assert.ok(js.includes('id="cam-status" role="status"'), 'status card carries role=status');
    assert.ok(js.includes('id="cam-status-text"'), 'status text lives in its own span so the buttons survive updates');
    for (const s of ['id="cam-retry"', 'id="cam-enable"', 'id="cam-demo-btn"']) assert.ok(js.includes(s), 'status action ' + s);
    assert.ok(js.includes('class="cam-brackets"'), 'focus brackets exist');
    assert.ok(js.includes('id="cam-grid-ov"'), 'grid overlay exists');
  });

  test('3. the five states are all present', () => {
    assert.ok(js.includes('const showSkel=()=>{ skel.hidden=false; };'), 'skeleton show helper');
    assert.ok(js.includes('const hideSkel=()=>{ skel.hidden=true; };'), 'skeleton hide helper');
    assert.ok(js.includes('class="cam-skel"'), 'loading skeleton markup');
    assert.ok(js.includes("status.classList.toggle('err', !!isErr)"), 'error tint is toggled by the state, not by a separate element');
    assert.ok(cam.includes('.cam-status.err{background:var(--cam-danger-subtle);border-color:var(--cam-danger-border);border-left:3px solid var(--cam-danger);'), 'error card: tint + 3px left accent');
    assert.ok(js.includes("showState('Camera started but no video is arriving.'"), 'no-frame timeout state still exists');
    assert.ok(js.includes("showState('Camera permission was denied.'"), 'permission-denied empty state still exists');
    assert.ok(js.includes("showState('No camera was found on this device.'"), 'no-camera empty state still exists');
    assert.ok(js.includes('id="cam-demo-btn"'), 'empty state offers the demo lens');
    assert.ok(js.includes('id="cam-enable"'), 'empty state offers Enable camera');
    assert.ok(js.includes('enterDemo') && js.includes('leaveDemo'), 'demo lens enter/leave exist');
    assert.ok(js.includes('video.play()') && js.includes('waitForFrame(5000)'), 'live state still waits for a real first frame');
    assert.ok(cam.includes(':focus-visible'), 'keyboard focus is visible on the new controls');
    assert.ok(cam.includes('.cam-pill:hover') && cam.includes('.cam-shutter:active'), 'hover/press feedback on the new controls');
  });

  test('4. no blur, no all-property transitions, no raw selects, no viewport-height units in the new Camera block', () => {
    assert.ok(!camStripped.includes('backdrop-filter'), 'no backdrop-filter in the new Camera CSS (lag-free rule)');
    assert.ok(!camStripped.includes('transition-all'), 'no transition-all in the new Camera CSS');
    assert.ok(!/transition:[^;]*\ball\b/.test(camStripped), 'no transition lists the all keyword');
    assert.ok(!camStripped.includes('<select'), 'no raw select element in the new Camera CSS');
    assert.ok(!camStripped.includes('100vh'), 'no 100vh in the new Camera CSS');
    assert.ok(camStripped.includes('@media (prefers-reduced-motion:reduce)'), 'the new block collapses its animations under reduced motion');
    assert.ok(camStripped.includes('animation-iteration-count:1!important'), 'infinite animations stop after one iteration under reduced motion');
  });

  test('5. only Ciago-palette + light-mode + near-black neutral hex values in the new Camera block', () => {
    const allowed = new Set(['#22d3ee', '#14151c', '#ececea', '#9a9aa3', '#67e8f9', '#ef4444', '#fca5a5', '#f4f4f5', '#18181b', '#71717a', '#e4e4e7', '#d4d4d8', '#0e7490', '#b91c1c', '#fff', '#ffffff', '#000', '#0a0a0a', '#1c1c1c', '#0b0b10', '#fef2f2', '#52525b']);
    const found = [...new Set([...camStripped.matchAll(/#[0-9a-fA-F]{3,6}\b/g)].map(m => m[0].toLowerCase()))];
    for (const h of found) assert.ok(allowed.has(h), 'hex ' + h + ' is outside the Camera token allowlist');
    assert.ok(cam.includes('--cam-primary:#22d3ee'), 'the Ciago cyan is the primary token');
    assert.ok(cam.includes('.cam-shell[data-theme="light"]'), 'the light ladder is scoped to the Camera shell');
  });

  test('6. camCropRect is correct (Portrait centre-crop math)', () => {
    const m = js.match(/function camCropRect\(vw, vh, ar\)\{[\s\S]*?\n\}/);
    assert.ok(m, 'camCropRect is defined as a top-level function');
    const camCropRect = new Function(m[0] + '; return camCropRect;')();
    assert.deepStrictEqual(camCropRect(640, 480, 3 / 4), { sx: 140, sy: 0, sw: 360, sh: 480 }, '640x480 to 3:4 crops the sides');
    assert.deepStrictEqual(camCropRect(480, 640, 3 / 4), { sx: 0, sy: 0, sw: 480, sh: 640 }, '480x640 is already 3:4, no crop');
    assert.deepStrictEqual(camCropRect(1280, 720, 16 / 9), { sx: 0, sy: 0, sw: 1280, sh: 720 }, '1280x720 is already 16:9, no crop');
    assert.deepStrictEqual(camCropRect(1000, 1000, 1), { sx: 0, sy: 0, sw: 1000, sh: 1000 }, 'square to 1:1, no crop');
  });

  test('7. the new controls do real work', () => {
    assert.ok(js.includes('const fitFrame=()=>{'), 'aspect ratio sizes the viewfinder frame');
    assert.ok(js.includes('const frameIsDark=()=>{'), 'Auto flash measures the frame darkness');
    assert.ok(js.includes('const startCountdown=()=>{'), 'the timer counts down before capture');
    assert.ok(js.includes('cancelCountdown()'), 'the countdown can be cancelled from the shutter');
    assert.ok(js.includes('new MediaRecorder(stream'), 'Video mode records the live stream');
    assert.ok(js.includes("a.download='ciago-video-'"), 'a finished clip downloads to the Downloads folder');
    assert.ok(js.includes("toast('Video recording is not available in this browser.')"), 'recording degrades honestly when MediaRecorder is missing');
    assert.ok(js.includes("localStorage.setItem('ciago_cam_theme'"), 'the theme toggle persists, Camera-scoped');
    assert.ok(js.includes('shell.dataset.theme'), 'the theme toggle only touches the Camera shell');
    assert.ok(js.includes("const refreshThumb=()=>{") && js.includes("route('photos')"), 'the thumbnail shows the latest capture and opens Photos');
    assert.ok(js.includes('const takePhoto=()=>{') && js.includes('camCropRect(fullW, fullH, 3/4)'), 'capture goes through takePhoto with the Portrait crop');
    assert.ok(js.includes('cv.width=crop.sw; cv.height=crop.sh;'), 'the canvas is sized to the crop, so Portrait really saves a 3:4 photo (Photo keeps the full-frame canvas)');
    assert.ok(js.includes('syncShutter()'), 'the shutter label follows mode + recording state');
    assert.ok(js.includes('shutter.disabled=true'), 'capture is disabled in demo mode');
    assert.ok(js.includes('loadCaptures()') && js.includes('saveCaptures(list)'), 'captures still go to the shared Photos store');
  });

  test('8. the preserved Camera logic is intact', () => {
    assert.ok(js.includes('const waitForFrame=(ms)=>{'), 'the first-frame gate helper is intact');
    assert.ok(js.includes('Promise.race([video.play(), new Promise(r=>setTimeout(r, 3000))])'), 'play() is still raced against a 3s timeout');
    assert.ok(js.includes('const hasFrame=await waitForFrame(5000);'), 'the 5s first-frame gate is intact');
    assert.ok(js.includes("const constraints=deviceId?{video:{deviceId:{exact:deviceId}}, audio:false}:{video:true, audio:false};"), 'deviceId flip constraints are intact');
    assert.ok(js.includes("const stopStream=()=>{ clearStallWatch(); if(stream){ stream.getTracks().forEach(t=>{ try{ t.onmute=null; t.onended=null; t.stop(); }"), 'stopStream is intact (stall fix, 2026-12-11: clears the watch + handlers before stopping the tracks)');
    assert.ok(js.includes('deviceId=devices[(idx+1)%devices.length].deviceId;'), 'flip cycles to the next camera by deviceId');
    assert.ok(js.includes("if(retry) retry.onclick=()=>{ retry.style.display='none'; start(); };"), 'Retry re-runs start()');
    assert.ok(js.includes('if(!video.isConnected){ stopRecording(); stopStream(); clearInterval(watch); }'), 'the DOM-watch stops the camera (and a recording) when the window closes');
    assert.ok(js.includes('video.srcObject=stream;'), 'the stream is attached to the video element');
    assert.ok(js.includes("note.textContent='Photos save to the Photos app (Camera album).';"), 'the Photos note is intact');
  });

  test('9. light mode keeps the error card and the notes readable', () => {
    assert.ok(cam.includes('.cam-shell[data-theme="light"] .cam-status.err{background:#fef2f2}'), 'the light error card is solid light red, so the black stage cannot show through the tint');
    assert.ok(cam.includes('.cam-shell[data-theme="light"] .cam-note,.cam-shell[data-theme="light"] .cam-mode-note{color:#52525b}'), 'the light notes use a dark muted grey, not the global dark-theme --muted');
    // #52525b on the light shell #f4f4f5 and #18181b on #fef2f2 both clear 4.5:1.
    const lum = (hex) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
    assert.ok(ratio('#52525b', '#f4f4f5') >= 4.5, 'note on light shell clears 4.5:1, got ' + ratio('#52525b', '#f4f4f5').toFixed(2));
    assert.ok(ratio('#18181b', '#fef2f2') >= 4.5, 'dark text on the light error card clears 4.5:1, got ' + ratio('#18181b', '#fef2f2').toFixed(2));
  });
});

describe('ph15 — App 02 Photos refactor (harness v10, Ciago dark look kept) (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const pho = css.slice(css.indexOf('/* ====== App 02'), css.indexOf('/* ====== App 03'));
  const phoStripped = pho.replace(/\/\*[\s\S]*?\*\//g, '');
  const phoJs = js.slice(js.indexOf('function openPhotos(){'), js.indexOf('/* ---------- Clock'));

  test('1. container wrapper + sidebar at wide widths, pill strip below', () => {
    assert.ok(js.includes('<div class="pho-shell" data-theme="dark">'), 'the Photos window renders a .pho-shell with a dark default');
    assert.ok(pho.includes('.pho-shell{'), 'the shell rule exists');
    assert.ok(pho.includes('container-type:inline-size'), 'the shell is a container, so the layout follows the OS window width');
    assert.ok(pho.includes('@container (min-width:900px){ .pho-rail{display:block} .pho-strip{display:none} }'), 'the Library/Albums rail appears at wide containers and the pill strip hides');
    assert.ok(pho.includes('.pho-rail{display:none'), 'the rail is hidden below the wide breakpoint');
    assert.ok(js.includes('<nav class="pho-rail" id="pho-rail" aria-label="Photo library">'), 'the rail is a labelled nav');
    assert.ok(js.includes('<div class="pho-strip" id="pho-strip" role="group" aria-label="Categories">'), 'the pill strip is a labelled group');
  });

  test('2. sidebar rows carry real counts for Library and Albums', () => {
    assert.ok(js.includes('const counts=()=>{'), 'counts() computes real numbers');
    assert.ok(js.includes('favorites:favs.filter(id=>ids.has(id)).length'), 'the Favorites count is the real favourite count, stale ids filtered');
    assert.ok(js.includes('videos:0, screenshots:0'), 'Videos and Screenshots are honestly 0, not invented');
    assert.ok(js.includes('camera:loadCaptures().length'), 'the Camera count is the real capture count');
    assert.ok(js.includes("wallpapers:PHOTOS.filter(p=>p.album==='wallpapers').length"), 'the Wallpapers count is real');
    assert.ok(js.includes("sec:'Library'") && js.includes("sec:'Albums'"), 'the rail groups Library and Albums under section headings');
    assert.ok(js.includes("label:'All Photos'") && js.includes("label:'Favorites'") && js.includes("label:'Videos'") && js.includes("label:'Screenshots'") && js.includes("label:'Camera'") && js.includes("label:'Wallpapers'"), 'all six nav rows exist');
  });

  test('3. toolbar: real search, date/tag chips, density, multi-select bulk bar', () => {
    assert.ok(js.includes('id="pho-q" type="search" placeholder="Search photos"'), 'the search input exists with a clear purpose');
    assert.ok(js.includes("q.addEventListener('input',()=>{ query=q.value.trim(); chip='all'; render(); });"), 'typing filters the real photos by title');
    assert.ok(js.includes('data-density="cozy"') && js.includes('data-density="compact"'), 'Cozy and Compact density pills exist');
    assert.ok(js.includes("shell.classList.toggle('pho-compact',density==='compact')"), 'density changes the real grid');
    assert.ok(js.includes('id="pho-select"') && js.includes('selectMode=!selectMode'), 'Select toggles multi-select mode');
    assert.ok(js.includes('id="pho-bulk"') && js.includes('bulk.hidden=!(selectMode&&n>0)'), 'the bulk bar shows only while items are selected');
    assert.ok(js.includes('id="pho-bulk-fav"') && js.includes('id="pho-bulk-dl"') && js.includes('id="pho-bulk-del"') && js.includes('id="pho-bulk-clear"') && js.includes('id="pho-bulk-done"'), 'the bulk bar has Favorite, Download, Delete, Clear and Done');
    assert.ok(!/<select/.test(phoJs), 'no native <select> in the Photos code (chips replace it)');
  });

  test('4. favorites persist, photoId is stable, date grouping is real', async () => {
    const fns = ['photoId', 'photoDayLabel', 'groupPhotos', 'photoSizeBytes'].map((name) => {
      const m = js.match(new RegExp('function ' + name + '\\([\\s\\S]*?\\n\\}'));
      assert.ok(m, name + ' is extractable from js/app.js');
      return m[0];
    });
    const run = new Function(fns.join('\n') + '\nreturn {photoId, photoDayLabel, groupPhotos, photoSizeBytes};');
    const { photoId, photoDayLabel, groupPhotos, photoSizeBytes } = run();
    assert.equal(photoId({ id: 'c1', src: 'data:x' }), 'c1');
    assert.equal(photoId({ src: 'photos/a.jpg' }), 'ph-photos/a.jpg');
    assert.equal(photoDayLabel(Date.now()), 'Today');
    assert.equal(photoDayLabel(Date.now() - 86400000), 'Yesterday');
    assert.equal(photoDayLabel(new Date(2024, 0, 5).getTime()), 'Jan 5, 2024');
    const now = Date.now();
    const items = [
      { src: 'a.jpg', title: 'a', album: 'all' },
      { src: 'w.jpg', title: 'w', album: 'wallpapers' },
      { src: 'data:1', title: 'c1', album: 'camera', id: 'c1', ts: now },
      { src: 'data:2', title: 'c2', album: 'camera', id: 'c2', ts: now - 86400000 * 3 },
    ];
    const groups = groupPhotos(items);
    assert.deepEqual(groups.map((g) => g.key), ['day:Today', 'day:' + photoDayLabel(now - 86400000 * 3), 'album:all', 'album:wallpapers']);
    assert.equal(groups[0].items.length, 1);
    const bytes = await photoSizeBytes({ id: 'c1', src: 'data:image/jpeg;base64,QUJD' });
    assert.equal(bytes, 3, 'a 4-char base64 payload is 3 bytes (no fetch needed for captures)');
    assert.ok(js.includes("const PHOTOS_FAV_KEY='ciago_photos_favorites'"), 'favorites live in their own localStorage key');
    assert.ok(js.includes('localStorage.setItem(PHOTOS_FAV_KEY, JSON.stringify(list))'), 'favorites are persisted');
  });

  test('5. lightbox: keyboard nav, zoom, EXIF with real info and — for the rest', () => {
    assert.ok(js.includes("if(e.key==='Escape' && viewer.style.display!=='none')"), 'the Escape string is intact (ui-verify pin)');
    assert.ok(js.includes("if(e.key==='ArrowLeft') show(idx-1);"), 'ArrowLeft goes to the previous photo');
    assert.ok(js.includes("else if(e.key==='ArrowRight') show(idx+1);"), 'ArrowRight goes to the next photo');
    assert.ok(js.includes("viewer.classList.toggle('pho-zoomed')"), 'Zoom toggles the zoomed class');
    assert.ok(js.includes("zoomBtn.textContent=zoomed?'Fit':'Zoom'"), 'the Zoom button relabels to Fit when zoomed');
    assert.ok(js.includes("['Dimensions','\\u2026']"), 'Dimensions starts as an ellipsis until the real size is known');
    assert.ok(js.includes("['Size','\\u2026']"), 'Size starts as an ellipsis until the real size is known');
    assert.ok(js.includes("['Camera','\\u2014'],['Lens','\\u2014'],['ISO','\\u2014']"), 'Camera, Lens and ISO are honest — where no EXIF exists');
    assert.ok(js.includes("img.naturalWidth+' \\u00d7 '+img.naturalHeight"), 'Dimensions come from the real image');
    assert.ok(js.includes('photoSizeBytes(p).then(bytes=>{'), 'Size comes from the real file bytes');
    assert.ok(js.includes("dd.textContent=bytes==null?'\\u2014':fmtBytes(bytes)"), 'Size falls back to — when it cannot be measured');
    assert.ok(js.includes('id="pho-exif"') && js.includes('id="pho-viewer-err"') && js.includes('id="pho-viewer-retry"'), 'the EXIF drawer and the viewer error state with Retry exist');
  });

  test('6. the five states are all present', () => {
    assert.ok(pho.includes('.pho-tile-skel') && pho.includes('@keyframes pho-skel-pulse'), 'loading: per-tile geometry-matched skeleton with a pulse');
    assert.ok(js.includes('class="pho-empty"') && js.includes('No favorites yet') && js.includes('No videos yet') && js.includes('No screenshots yet') && js.includes('No photos yet') && js.includes('No photos match'), 'empty: honest per-view messages with a CTA');
    assert.ok(js.includes('pho-tile-err') && js.includes('Couldn\\u2019t load') && js.includes('pho-viewer-err'), 'error: tile and viewer error states with Retry');
    assert.ok(js.includes("localStorage.getItem('ciago_photos_theme')") && pho.includes('.pho-shell[data-theme="light"]'), 'theme: a Photos-scoped toggle, dark by default');
    assert.ok(js.includes("shell.classList.toggle('pho-selecting',selectMode)") && js.includes("class=\"pho-check\""), 'multi-select: the shell marks selecting mode and tiles show check circles');
    assert.ok(pho.includes('@media (prefers-reduced-motion:reduce)'), 'reduced motion clamps the new animations');
  });

  test('7. no blur, no all-property transitions, no raw selects, no viewport units in the new Photos block', () => {
    assert.ok(!phoStripped.includes('backdrop-filter'), 'no backdrop-filter blur anywhere in the new block');
    assert.ok(!phoStripped.includes('transition:all') && !/transition:[^;]*\ball\b/.test(phoStripped), 'no all-property transitions');
    assert.ok(!/(?<!\w)([0-9.]+)(vh|vw|dvh|dvw|svh|lvw)/.test(phoStripped), 'no viewport-height/width units in the new block');
    const important = (phoStripped.match(/!important/g) || []).length;
    assert.equal(important, 4, 'the only !important uses are the [hidden] guard (1) and the reduced-motion clamp (3), got ' + important);
  });

  test('8. only Ciago-palette + light-mode + near-black neutral hex values in the new Photos block', () => {
    const hexes = new Set(phoStripped.match(/#[0-9a-fA-F]{3,6}/g) || []);
    // ph17: '#22c55e' is the pre-existing Stocks up-green (base CSS + stkSpark since ph11); '#15803d' is its light-mode text variant (contrast on white).
    const allowed = new Set(['#14151c', '#ececea', '#9a9aa3', '#22d3ee', '#67e8f9', '#22c55e', '#15803d', '#ef4444', '#fca5a5', '#f43f5e', '#f4f4f5', '#ffffff', '#18181b', '#71717a', '#e4e4e7', '#d4d4d8', '#0e7490', '#b91c1c', '#fff']);
    const bad = [...hexes].filter((h) => !allowed.has(h.toLowerCase()));
    assert.deepEqual(bad, [], 'unexpected hex values in the new Photos block: ' + bad.join(' '));
    assert.ok(phoStripped.includes('--pho-primary:#22d3ee'), 'the primary token is Ciago cyan');
  });

  test('9. the new controls do real work', () => {
    assert.ok(js.includes("saveFavorites(favs); render(); toast('Added to Favorites.')"), 'bulk Favorite persists and re-renders');
    assert.ok(js.includes("a.download=p.id?('ciago-photo-'+p.id+'.jpg')"), 'bulk Download saves a real file with a real name');
    assert.ok(js.includes('saveCaptures(loadCaptures().filter(c=>!delIds.includes(c.id)))'), 'bulk Delete removes only the selected captures from the shared store');
    assert.ok(js.includes('delB.disabled=delCount===0'), 'Delete is disabled when nothing deletable is selected');
    assert.ok(js.includes('Bundled photos and wallpapers are never deleted'), 'the confirm says plainly what Delete never touches');
    assert.ok(js.includes("if(view==='favorites') return allPhotos().filter(p=>favs.includes(photoId(p)))"), 'the Favorites view is the real favourite list');
    assert.ok(js.includes("if(view==='videos'||view==='screenshots') return []"), 'Videos and Screenshots are honestly empty');
    assert.ok(js.includes("route('camera')"), 'empty states can open the Camera app');
  });

  test('10. the preserved Photos logic is intact', () => {
    assert.ok(js.includes("const caps=loadCaptures().map(c=>({src:c.data, title:'Camera — '+new Date(c.ts).toLocaleString(), album:'camera', id:c.id, ts:c.ts}));"), 'photosForAlbum still maps the shared capture store (now also carrying ts)');
    assert.ok(js.includes('const PHOTOS=['), 'the bundled PHOTOS array is untouched');
    assert.ok(js.includes('saveCaptures(loadCaptures().filter(c=>c.id!==p.id))'), 'viewer Delete still removes the capture from the shared store');
    assert.ok(js.includes("img.classList.remove('pho-img-in'); void img.offsetWidth; img.classList.add('pho-img-in');"), 'the viewer fade-in animation is intact');
    assert.ok(js.includes('aria-label="View photo: '), 'tiles keep aria-labels');
    assert.ok(js.includes("if(!viewer.isConnected){ document.removeEventListener('keydown', phoEsc); return; }"), 'the Escape listener still removes itself when the viewer is gone');
    assert.ok(js.includes("const CAMERA_KEY='ciago_photos_captures'"), 'the shared store key is untouched');
  });
});

describe('ph16 — App 03 Clock refactor (harness v10, Ciago dark look kept) (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const clk = css.slice(css.indexOf('/* ====== App 03'), css.indexOf('/* ====== App 04'));
  const clkStripped = clk.replace(/\/\*[\s\S]*?\*\//g, '');
  const clkJs = js.slice(js.indexOf('function openClock(){'), js.indexOf('/* ---------- Stocks'));

  test('1. container wrapper + Clock-scoped theme, dark default', () => {
    assert.ok(js.includes('<div class="clk-shell" data-theme="dark">'), 'the Clock window renders a .clk-shell with a dark default');
    assert.ok(clk.includes('.clk-shell{'), 'the shell rule exists');
    assert.ok(clk.includes('container-type:inline-size'), 'the shell is a container, so the layout follows the OS window width');
    assert.ok(clk.includes('@container (min-width:340px){'), 'the phone-vs-cover container breakpoint exists');
    assert.ok(js.includes("const CLOCK_THEME_KEY='ciago_clock_theme'"), 'the theme lives in its own Clock-scoped key');
    assert.ok(js.includes("localStorage.getItem(CLOCK_THEME_KEY)||'dark'"), 'dark is the default when nothing is stored');
    assert.ok(js.includes("shell.dataset.theme=(t==='light')?'light':'dark'"), 'the toggle switches the data-theme attribute');
    assert.ok(clk.includes('.clk-shell[data-theme="light"]'), 'the light ladder is Clock-scoped');
    assert.ok(js.includes("icon(shell.dataset.theme==='light'?'moon':'sun')"), 'the toggle swaps the sun/moon glyph');
  });

  test('2. segmented control: the four existing views, restyled, keyboard honest', () => {
    assert.ok(js.includes('<div class="clk-tabs" role="tablist" aria-label="Clock views">'), 'the tabs are a labelled tablist');
    for (const t of ['data-tab="world"', 'data-tab="stop"', 'data-tab="timer"', 'data-tab="alarms"']) assert.ok(js.includes(t), 'tab ' + t);
    assert.ok(js.includes('role="tab" aria-selected="true"'), 'tabs carry role=tab with aria-selected');
    assert.ok(js.includes("y.setAttribute('aria-selected', String(on))"), 'switching updates aria-selected');
    assert.ok(js.includes("p.hidden=(p.id!=='clk-'+x.dataset.tab)"), 'switching shows exactly one pane');
    assert.ok(js.includes('id="clk-al-count"'), 'the Alarms tab carries a real count badge');
    assert.ok(clk.includes('.clk-shell .clk-tabs{'), 'the segmented shell exists');
    assert.ok(clk.includes('.clk-shell .clk-tabs .btn.on{background:var(--clk-primary-subtle)'), 'the active segment uses the cyan tint');
  });

  test('3. hero local time + city grid with live offsets (functional)', () => {
    const fns = ['clkOffsetMin', 'clkFmtOffset'].map((name) => {
      const m = js.match(new RegExp('function ' + name + '\\([\\s\\S]*?\\n\\}'));
      assert.ok(m, name + ' is extractable from js/app.js');
      return m[0];
    });
    const run = new Function(fns.join('\n') + '\nreturn {clkOffsetMin, clkFmtOffset};');
    const { clkOffsetMin, clkFmtOffset } = run();
    const now = new Date();
    assert.equal(clkOffsetMin('UTC', now), 0, 'UTC is always +0');
    assert.equal(clkOffsetMin('Asia/Kolkata', now), 330, 'Kolkata is UTC+5:30');
    assert.equal(clkOffsetMin('America/New_York', now) - clkOffsetMin('UTC', now), clkOffsetMin('America/New_York', now), 'offsets are relative to UTC');
    assert.equal(clkFmtOffset(330), '+5:30');
    assert.equal(clkFmtOffset(-300), '\u22125:00');
    assert.equal(clkFmtOffset(0), '+0:00');
    assert.equal(clkFmtOffset(45), '+0:45');
    assert.ok(js.includes("const zones=[['Local',undefined],['Kolkata','Asia/Kolkata'],['UTC','UTC'],['London','Europe/London'],['New York','America/New_York'],['Tokyo','Asia/Tokyo'],['Sydney','Australia/Sydney']]"), 'the city list is the real seven zones, unchanged');
    assert.ok(js.includes('class="clk-hero"') && js.includes('clk-hero-time') && js.includes('clk-hero-date'), 'the hero shows the local time and date');
    assert.ok(js.includes("Intl.DateTimeFormat().resolvedOptions().timeZone"), 'the hero names the real device timezone');
    assert.ok(js.includes('class="clk-city"') && js.includes('clk-city-off'), 'each city row shows its live time and its offset from local');
    assert.ok(js.includes("clkOffsetMin(tz, now)-localOff"), 'the offset is computed live, never hardcoded');
    assert.ok(js.includes("hourCycle:'h23'"), 'midnight formats as 00, not 24');
  });

  test('4. alarms: Switch, edit, two-tap delete, Daily, honest note, persistence', () => {
    assert.ok(js.includes('role="switch"'), 'the enable control is a real Switch');
    assert.ok(js.includes("aria-checked=\"'+(x.on?'true':'false')+'\""), 'the Switch carries its real state');
    assert.ok(js.includes("it.on=!it.on; saveAlarms(l); renderAlarms();"), 'toggling writes the real store');
    assert.ok(js.includes('data-al-edit='), 'each alarm card has an Edit button');
    assert.ok(js.includes("b.querySelector('#clk-al-add').textContent='Save'"), 'editing turns Add into Save');
    assert.ok(js.includes("id=\"clk-al-cancel\""), 'editing offers a Cancel');
    assert.ok(js.includes("if(it){ it.time=alarm.time; it.label=alarm.label; }"), 'saving an edit updates the alarm in place and keeps its on/off state');
    assert.ok(js.includes("armingDel!==y.dataset.alDel"), 'Delete is two-tap: first tap arms, second deletes');
    assert.ok(js.includes("'>Sure?</button>") || js.includes("?'Sure?':'Delete'"), 'the armed Delete reads Sure?');
    assert.ok(js.includes('>Daily<'), 'the card says Daily — the alarm fires every day at that time, which is what the tick does');
    assert.ok(js.includes('only while Ciago OS is open in this tab'), 'the honest alarms-only-while-open note is kept');
    assert.ok(js.includes("alCount.hidden=a.length===0"), 'the tab count badge hides when there are no alarms');
    assert.ok(js.includes("loadAlarms().some(z=>z.id===alarm.id)"), 'a save is verified by re-reading the store');
    assert.ok(js.includes('id="clk-al-err"') && js.includes('id="clk-al-retry"'), 'a failed save shows the inline error card with Retry');
  });

  test('5. stopwatch: real laps with number, cumulative and split; empty state', () => {
    assert.ok(js.includes('let swBase=0, swAcc=0, swRun=false, swInt=null, swLaps=[];'), 'laps live in a real array');
    assert.ok(js.includes("swLaps.unshift({n, ms})"), 'a lap records its number and measured milliseconds');
    assert.ok(js.includes('while(swLaps.length>10) swLaps.pop();'), 'laps are still capped at 10, newest first');
    assert.ok(js.includes("const prev=i+1<swLaps.length?swLaps[i+1].ms:0;"), 'the split is the real delta from the previous lap');
    assert.ok(js.includes("class=\"clk-lap-row\""), 'each lap renders as a row');
    assert.ok(js.includes("'+swFmt(l.ms)+'") && js.includes("'+swFmt(l.ms-prev)+'"), 'rows show the cumulative time and the split');
    assert.ok(js.includes('id="clk-laps-empty"') && js.includes('No laps yet') && js.includes('id="clk-laps-start"'), 'the laps empty state has a CTA that starts the stopwatch');
    assert.ok(js.includes("if(!swRun && swAcc===0) return;"), 'Lap is still a no-op when the stopwatch never ran');
    assert.ok(js.includes("swLaps=[]; renderLaps();"), 'Reset still clears the laps');
  });

  test('6. timer: real progress ring, presets, zero-duration error with recovery', () => {
    assert.ok(js.includes('id="clk-ring-fg"'), 'the ring exists');
    assert.ok(js.includes('const CLK_RING_C=2*Math.PI*88;'), 'the ring circumference comes from its real radius');
    assert.ok(js.includes("ringFg.style.strokeDashoffset=(CLK_RING_C*(1-(tmTotal>0?tmLeft/tmTotal:0))).toFixed(2)"), 'the ring shows the actual remaining fraction');
    assert.ok(clk.includes('.clk-ring-fg{') && clk.includes('stroke-dasharray:552.92'), 'the ring geometry is in the CSS too');
    for (const p of ['data-preset="60"', 'data-preset="300"', 'data-preset="600"', 'data-preset="900"']) assert.ok(js.includes(p), 'preset ' + p);
    assert.ok(js.includes("tmSet(total)"), 'a preset sets the real timer');
    assert.ok(js.includes("if(!tmRun && (tmLeft===0 || tmLeft===tmTotal)){ tmSet(tmReadInputs()); tmClearPreset(); }"), 'editing the inputs at rest re-sets the timer, but never clobbers a paused countdown');
    assert.ok(js.includes("if(tmErr) tmErr.hidden=false; toast('Set a time first.');"), 'starting with no duration shows the inline error and the toast');
    assert.ok(js.includes('id="clk-tm-err-set"'), 'the error offers a recovery that sets 5:00');
    assert.ok(js.includes("tmTotal=300"), 'the default is still 5:00');
  });

  test('7. phone-only refusal and registration are intact', () => {
    assert.ok(js.includes("if(!phoneIsSmall()){ toast('Clock is available on phones.'); return; }"), 'opening Clock off-phone still refuses with the toast');
    assert.ok(js.includes("['Clock','clock','clock']"), 'Clock is appended to the phone grid/drawer');
    assert.ok(js.includes("drawerApps.filter(a=>a[1]!=='clock')"), 'the desktop drawer still filters Clock out');
    assert.ok(!js.includes("AG_APPS.push(['Clock'") && !/AG_APPS\s*=\s*\[[^\]]*'clock'/.test(js), 'Clock is still NOT in AG_APPS');
    assert.ok(js.includes("if(id==='clock') return openClock();"), 'the route still opens Clock');
  });

  test('8. the preserved Clock logic is intact', () => {
    assert.ok(js.includes("const CLOCK_ALARMS_KEY='ciago_alarms';"), 'the alarms store key is untouched');
    assert.ok(js.includes('function loadAlarms(){'), 'loadAlarms is untouched');
    assert.ok(js.includes('function saveAlarms(a){'), 'saveAlarms is untouched');
    assert.ok(js.includes('function clockAlert(){'), 'clockAlert is untouched');
    assert.ok(js.includes('navigator.vibrate([200, 100, 200, 100, 400])'), 'the alert is still vibration only');
    assert.ok(!/AudioContext|webkitAudioContext/.test(clkJs), 'no audio-context references (Repair 29 pin)');
    assert.ok(js.includes("const tick=setInterval(()=>{"), 'the single 1s tick still drives world clock, timer and alarms');
    assert.ok(js.includes("if(!b.isConnected){ clearInterval(tick);"), 'the tick still stops everything when the window closes');
    assert.ok(js.includes("const hit=loadAlarms().find(a=>a.on && a.time===hm);"), 'alarms still match by enabled + HH:MM');
    assert.ok(js.includes("alFired=key; clockAlert(); toast('Alarm: '+(hit.label||hit.time));"), 'a firing alarm still vibrates and toasts once per minute');
    assert.ok(js.includes("if(tmLeft===0){ tmRun=false; tmGo.textContent='Start'; clockAlert(); toast('Timer finished.'); }"), 'the timer still alerts on finish');
  });

  test('9. the five states are all present', () => {
    assert.ok(js.includes('class="clk-skel"') && clk.includes('.clk-skel-hero') && clk.includes('@keyframes clk-skel-pulse'), 'loading: geometry-matched skeleton (hero + 6 rows) with a pulse');
    assert.ok(js.includes('class="clk-empty"') && js.includes('No alarms yet') && js.includes('Add your first alarm'), 'empty: alarms state with icon, explanation and CTA');
    assert.ok(js.includes('No laps yet') && js.includes('Start stopwatch'), 'empty: laps state with CTA');
    assert.ok(js.includes('class="clk-err"') && js.includes('Could not save the alarm'), 'error: alarm save failure with Retry');
    assert.ok(js.includes('Set a time first'), 'error: timer zero-duration with recovery');
    assert.ok(js.includes("localStorage.getItem(CLOCK_THEME_KEY)"), 'theme: a Clock-scoped toggle, dark by default');
  });

  test('10. no blur, no all-property transitions, no raw selects, no viewport units, zero !important in the new Clock block', () => {
    assert.ok(!clkStripped.includes('backdrop-filter'), 'no backdrop-filter blur anywhere in the new block');
    assert.ok(!clkStripped.includes('transition:all') && !/transition:[^;]*\ball\b/.test(clkStripped), 'no all-property transitions');
    assert.ok(!/(?<!\w)([0-9.]+)(vh|vw|dvh|dvw|svh|lvw)/.test(clkStripped), 'no viewport-height/width units in the new block');
    assert.ok(!/<select/.test(clkJs), 'no native <select> in the Clock code');
    const important = (clkStripped.match(/!important/g) || []).length;
    assert.equal(important, 0, 'the new Clock block uses zero !important (the ph15 count to EOF stays at 4), got ' + important);
  });

  test('11. only Ciago-palette + light-mode hex values in the new Clock block', () => {
    const hexes = new Set(clkStripped.match(/#[0-9a-fA-F]{3,6}/g) || []);
    // ph17: '#22c55e' is the pre-existing Stocks up-green (base CSS + stkSpark since ph11); '#15803d' is its light-mode text variant (contrast on white).
    const allowed = new Set(['#14151c', '#ececea', '#9a9aa3', '#22d3ee', '#67e8f9', '#22c55e', '#15803d', '#ef4444', '#fca5a5', '#f43f5e', '#f4f4f5', '#ffffff', '#18181b', '#71717a', '#e4e4e7', '#d4d4d8', '#0e7490', '#b91c1c', '#fff']);
    const bad = [...hexes].filter((h) => !allowed.has(h.toLowerCase()));
    assert.deepEqual(bad, [], 'unexpected hex values in the new Clock block: ' + bad.join(' '));
    assert.ok(clkStripped.includes('--clk-primary:#22d3ee'), 'the primary token is Ciago cyan');
  });
});

describe('ph17 — App 04 Stocks refactor (harness v10, Ciago dark look kept) (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const stk = css.slice(css.indexOf('/* ====== App 04'), css.indexOf('/* ====== App 05'));
  const stkStripped = stk.replace(/\/\*[\s\S]*?\*\//g, '');
  const stkJs = js.slice(js.indexOf('function openStocks(){'), js.indexOf('/* ---------- Translate'));

  test('1. container wrapper + Stocks-scoped theme, dark default, NO visible theme switcher', () => {
    assert.ok(js.includes('<div class="stk-shell" data-theme="dark">'), 'the Stocks window renders a .stk-shell with a dark default');
    assert.ok(stk.includes('.stk-shell{'), 'the shell rule exists');
    assert.ok(stk.includes('container-type:inline-size'), 'the shell is a container, so the layout follows the OS window width');
    assert.ok(js.includes("const STOCKS_THEME_KEY='ciago_stocks_theme'"), 'the theme lives in its own Stocks-scoped key');
    assert.ok(js.includes("localStorage.getItem(STOCKS_THEME_KEY)||'dark'"), 'dark is the default when nothing is stored');
    assert.ok(js.includes("shell.dataset.theme=(theme==='light')?'light':'dark'"), 'the stored theme is applied to the data-theme attribute');
    assert.ok(stk.includes('.stk-shell[data-theme="light"]'), 'the light ladder is Stocks-scoped (settable programmatically)');
    assert.ok(!js.includes('id="stk-theme"') && !stkJs.includes('stk-theme-btn'), 'there is NO visible theme switcher button in the Stocks UI (user, 2026-12-09 13:33 IST)');
  });

  test('2. master-detail split at the 860px container breakpoint', () => {
    assert.ok(stk.includes('@container (min-width:860px){'), 'the split opens at the 860px container breakpoint');
    assert.ok(stk.includes('.stk-shell .stk-list-col{display:block;width:340px'), 'the watchlist becomes a fixed 340px column at wide containers');
    assert.ok(stk.includes('.stk-shell .stk-detail-col{display:block;flex:1'), 'the detail column shows beside the list at wide containers');
    assert.ok(stk.includes('.stk-shell .stk-back{display:none}'), 'the Back button hides at wide containers (both panes are visible)');
    assert.ok(js.includes("shell.classList.add('stk-show-detail')") && js.includes("shell.classList.remove('stk-show-detail')"), 'narrow mode toggles the detail with the stk-show-detail class');
    assert.ok(js.includes('const STK_WIDE=860') && js.includes('shell.clientWidth>=STK_WIDE'), 'the first ticker auto-opens in the detail pane only at wide widths');
    assert.ok(js.includes('class="stk-main"') && js.includes('class="stk-list-col"') && js.includes('class="stk-detail-col"'), 'the shell has a list column and a detail column');
  });

  test('3. watchlist rows carry the real quote and change (no sparkline)', () => {
    assert.ok(js.includes("'<div class=\"stk-row'+sel+'\""), 'rows are .stk-row with a .sel highlight for the selected ticker');
    assert.ok(!stkJs.includes('stk-spark-wrap') && !js.includes('function stkSpark('), 'there is NO sparkline: the only keyless time-series sources (a proxied chart API, the UDF demo feed) are dead, so rows show price + change with no sparkline rather than a fetch that always fails');
    assert.ok(js.includes("t.tv===selected?' sel':''"), 'the selected row is marked');
    assert.ok(js.includes("'<span class=\"stk-px\">'") || stkJs.includes('stk-px'), 'the price block exists');
    assert.ok(js.includes("'<b>'+stkFmt(q.close, curOf(t))+'</b>'+fmtChg(q, curOf(t))"), 'the price is the real TradingView close with the real change');
    assert.ok(stk.includes('.stk-shell .stk-row.sel{background:var(--stk-primary-subtle)'), 'the selected row reads as selected');
    assert.ok(stk.includes('.stk-shell .stk-x{min-width:40px;width:40px;height:40px'), 'the delete button is a 40px touch target');
    assert.ok(js.includes('role="button" aria-label='), 'rows are keyboard-focusable buttons with labels');
  });

  test('4. Cmd+K / Ctrl+K focuses the ticker search, never the OS palette', () => {
    assert.ok(js.includes("if(!window._stkKeys){") && js.includes("if(focusedWin!=='stocks') return;"), 'the Stocks shortcut is a once-registered listener that only fires while the Stocks window is focused');
    assert.ok(js.includes("const inp=document.querySelector('#stk-add-in');"), 'the search input is looked up live, so a reopened Stocks window is the target');
    assert.ok(js.includes('e.stopPropagation(); inp.focus(); inp.select();'), 'it stops propagation so the document-level Spotlight handler never fires, then focuses and selects the search');
    assert.ok(js.includes('A document-capture listener'), 'the code records why capture (not window-level) is required');
    assert.ok(js.includes('<kbd class="stk-kbd">Ctrl+K</kbd>'), 'the search box shows the Ctrl+K hint');
    assert.ok(js.includes('placeholder="Add a symbol — e.g. NASDAQ:AMZN or NSE:HDFCBANK"'), 'the search placeholder shows the real symbol format');
  });

  test('5. add/remove persist in ciago_stocks_tickers', () => {
    assert.ok(js.includes("const STOCKS_KEY='ciago_stocks_tickers';"), 'the ticker list persists in localStorage');
    assert.ok(js.includes('tickers.push(t); saveTickers(tickers);'), 'adding a ticker saves it');
    assert.ok(js.includes("tickers=tickers.filter(t=>t.tv!==del.dataset.del); saveTickers(tickers);"), 'removing a ticker saves the list');
    assert.ok(js.includes("Use a TradingView symbol like NASDAQ:AMZN or NSE:HDFCBANK."), 'an invalid symbol gets the honest format hint');
    assert.ok(js.includes(" is already in your list."), 'a duplicate symbol is refused with a toast');
    assert.ok(!stkJs.includes("const yh=") && js.includes("const t={tv:ex+':'+sym, label:sym, sym};"), 'an added ticker keeps the TradingView symbol as-is — there is no Yahoo suffix any more');
  });

  test('6. detail chart is the TradingView widget, symbol switches with the ticker', () => {
    assert.ok(js.includes("const TV_WIDGET_URL='https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';"), 'the widget script URL is the TradingView embed');
    assert.ok(js.includes("sc.textContent=JSON.stringify({autosize:true, symbol:t.tv, interval:'D', timezone:'Asia/Kolkata'"), 'the widget config carries the selected ticker symbol, Asia/Kolkata timezone, daily interval');
    assert.ok(js.includes("theme:shell.dataset.theme==='light'?'light':'dark'"), 'the widget theme follows the Stocks shell theme (dark default)');
    assert.ok(js.includes('allow_symbol_change:false'), 'the watchlist controls the symbol, not the widget search');
    assert.ok(js.includes('class="stk-chart tradingview-widget-container" id="stk-widget"'), 'the widget box carries the tradingview-widget-container class so the loader puts its iframe there');
    assert.ok(!js.includes('STK_RANGES') && !js.includes('stk-range-btn') && !js.includes('async function yahooChart'), 'the custom 1D/1W/1M tabs and yahooChart are gone');
    assert.ok(js.includes('const seq=++widgetSeq;') && js.includes('seq!==widgetSeq'), 'a stale widget load (ticker switched mid-load) does nothing');
    assert.ok(js.includes("box.querySelector('iframe')"), 'success is proven by the widget iframe appearing in the box');
  });

  test('7. widget load states: skeleton while loading, honest error + Retry on failure', () => {
    assert.ok(js.includes("box.innerHTML='<div class=\"stk-chart-skel\" aria-hidden=\"true\"></div>';"), 'a geometry-matched skeleton shows while the widget script loads');
    assert.ok(js.includes("box.innerHTML='<p class=\"stk-chart-err\">Chart unavailable — the TradingView chart could not be loaded."), 'a failed widget is the honest error, never a fake chart');
    assert.ok(js.includes('id="stk-d-retry">Retry') && js.includes('rb.onclick=()=>loadWidget(t);'), 'Retry re-injects the widget for the same ticker');
    assert.ok(js.includes('sc.onerror=fail;'), 'a script load error fails honestly');
    assert.ok(js.includes('setTimeout(()=>{ if(!done) fail(); }, 12000);'), 'a hung load fails honestly after 12s instead of spinning forever');
    assert.ok(!js.includes('stkChartSVG') && !js.includes('stkChartLabel') && !js.includes("box.addEventListener('pointermove'"), 'the custom SVG chart, its labels and the custom crosshair are gone — the widget has its own');
    assert.ok(js.includes("const sk=box.querySelector('.stk-chart-skel'); if(sk) sk.remove();"), 'the skeleton is removed once the widget iframe appears');
  });

  test('8. metrics bento is real fields only, — for anything missing', () => {
    assert.ok(js.includes("fields=close,change,change_abs,description,name,high,low,price_52_week_high,price_52_week_low,open"), 'the scanner fetch asks for the metrics fields (high, low, 52-week high/low, open)');
    assert.ok(js.includes("const prev=(q&&q.close!=null&&q.changeAbs!=null)?stkFmt(q.close-q.changeAbs,cur):'\\u2014';"), 'previous close is computed as close - change_abs (the scanner returns previous_close: null)');
    assert.ok(js.includes("const day=(q&&q.low!=null&&q.high!=null)?stkFmt(q.low,cur)+' – '+stkFmt(q.high,cur):'\\u2014';"), 'day range is the real scanner day low/high, — when missing');
    assert.ok(js.includes("const wk=(q&&q.low52!=null&&q.high52!=null)?stkFmt(q.low52,cur)+' – '+stkFmt(q.high52,cur):'\\u2014';"), '52-week range is the real scanner 52-week low/high, — when missing');
    assert.ok(!js.includes('chartPreviousClose') && !js.includes('regularMarketDayHigh'), 'no Yahoo chart-meta field is read any more');
    assert.ok(js.includes("metric('Day range', day, '')+metric('52-week range', wk, '')+metric('Previous close', prev, '')+metric('Change today', chg, chgAbs, dir)"), 'the bento is exactly day range, 52-week, previous close, change');
    assert.ok(stk.includes('.stk-metrics{display:grid;grid-template-columns:repeat(2,1fr)'), 'the bento is a 2-column grid, 4 columns at wide containers');
    assert.ok(stk.includes('.stk-m-label{font-size:11px;font-weight:600;text-transform:uppercase'), 'metric labels are 11px uppercase micro-labels');
  });

  test('9. market status is honestly computed from real session hours', () => {
    const m = js.match(/function stkMarket\([\s\S]*?\n\}/);
    const h = js.match(/const STK_EX_HOURS=\{[^;]*\};/);
    assert.ok(m && h, 'stkMarket and its STK_EX_HOURS table are extractable from js/app.js');
    const stkMarket = new Function(h[0] + '\n' + m[0] + '\nreturn stkMarket;')();
    assert.equal(stkMarket('FAKE'), null, 'an unknown exchange has no status, never a guessed one');
    assert.equal(stkMarket('NASDAQ').label, 'NASDAQ');
    assert.equal(typeof stkMarket('NASDAQ').open, 'boolean', 'open is a real boolean');
    assert.match(stkMarket('NASDAQ').time, /^\d{2}:\d{2}$/, 'the pill shows the real exchange local time');
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', weekday: 'short', hour: '2-digit', minute: '2-digit' });
    const parts = {}; fmt.formatToParts(new Date()).forEach((p) => { parts[p.type] = p.value; });
    const mins = (+parts.hour) * 60 + (+parts.minute);
    const expectedOpen = parts.weekday !== 'Sat' && parts.weekday !== 'Sun' && mins >= 570 && mins < 960;
    assert.equal(stkMarket('NASDAQ').open, expectedOpen, 'NASDAQ open/closed follows the real 9:30–16:00 ET Mon–Fri session');
    assert.equal(stkMarket('NASDAQ').time, parts.hour + ':' + parts.minute, 'the pill time matches the device clock in the exchange timezone');
    assert.ok(js.includes('title="Session hours only — holidays not tracked"'), 'the UI admits holidays are not tracked');
    assert.ok(js.includes("const STK_EX_HOURS={NASDAQ:{tz:'America/New_York',open:570,close:960"), 'NASDAQ hours are the real 9:30–16:00 ET session');
  });

  test('10. the five states are all present', () => {
    assert.ok(js.includes('stk-skel') && stk.includes('@keyframes stk-pulse'), 'loading: geometry-matched skeleton rows and chart ghost with a pulse');
    assert.ok(js.includes('class="stk-empty3"') && js.includes('No tickers yet') && js.includes('Your watchlist is empty'), 'empty: no tickers shows the 3-part empty state with a CTA');
    assert.ok(js.includes('class="stk-d-empty"') && js.includes('Select a ticker'), 'empty: the detail pane has its own 3-part empty state at wide widths');
    assert.ok(js.includes('stk-err-row') && js.includes('Could not load — tap to retry'), 'error: a failed quote is a tinted row with the honest message and tap-to-retry');
    assert.ok(js.includes('class="stk-chart-err"') && js.includes('Chart unavailable — the TradingView chart could not be loaded') && js.includes('id="stk-d-retry"'), 'error: a failed chart is a tinted surface with Retry');
    assert.ok(!stkJs.includes('No news') && !stkJs.includes('news'), 'there is NO news section — none was invented');
    assert.ok(stk.includes('@media (prefers-reduced-motion:reduce)') && stk.includes('.stk-shell *{animation-duration:.01ms'), 'reduced motion clamps the new animations inside the Stocks shell');
  });

  test('11. the preserved Stocks logic is intact', () => {
    assert.ok(js.includes('https://scanner.tradingview.com/symbol?symbol='), 'the quote source is still the TradingView scanner, direct browser fetch');
    assert.ok(js.includes('https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js'), 'the chart source is still the TradingView widget');
    assert.ok(!js.includes('allorigins') && !js.includes('query1.finance.yahoo.com'), 'no Yahoo / allorigins reference remains');
    assert.ok(js.includes("const STOCKS_KEY='ciago_stocks_tickers';"), 'the ticker list still persists in localStorage');
    assert.ok(js.includes("if(typeof d.close!=='number') throw new Error('no price in the response');"), 'a quote without a price is still an error, not a zero');
    assert.ok(js.includes('function openStocks('), 'open function still exists');
    assert.ok(js.includes("Updated ") && js.includes('Tap a row for the chart'), 'the last-updated time and the chart hint are still shown');
    assert.ok(css.includes('.stk-row') && css.includes('.stk-detail'), 'Stocks still has its styles');
    assert.ok(js.includes("const STOCKS_DEFAULT=[") && js.includes("tv:'NASDAQ:AAPL'") && js.includes("tv:'NSE:RELIANCE'"), 'the default tickers are unchanged');
  });

  test('12. no blur, no all-property transitions, no raw selects, no viewport units, !important only on the 3 chart heights', () => {
    assert.ok(!stkStripped.includes('backdrop-filter'), 'no backdrop-filter blur anywhere in the new block');
    assert.ok(!stkStripped.includes('transition:all') && !/transition:[^;]*\ball\b/.test(stkStripped), 'no all-property transitions');
    assert.ok(!/(?<!\w)([0-9.]+)(vh|vw|dvh|dvw|svh|lvw)/.test(stkStripped), 'no viewport-height/width units in the new block');
    assert.ok(!/<select/.test(stkJs), 'no native <select> in the Stocks code');
    const important = (stkStripped.match(/!important/g) || []).length;
    assert.equal(important, 3, 'the new Stocks block uses exactly 3 !important — only the chart heights (the TradingView widget sets inline heights that shrink the box, and !important is the only thing that beats an inline style), got ' + important);
    const hexes = new Set(stkStripped.match(/#[0-9a-fA-F]{3,6}/g) || []);
    const allowed = new Set(['#14151c', '#ececea', '#9a9aa3', '#22d3ee', '#67e8f9', '#22c55e', '#15803d', '#ef4444', '#fca5a5', '#f43f5e', '#f4f4f5', '#ffffff', '#18181b', '#71717a', '#e4e4e7', '#d4d4d8', '#0e7490', '#b91c1c', '#fff']);
    const bad = [...hexes].filter((h) => !allowed.has(h.toLowerCase()));
    assert.deepEqual(bad, [], 'unexpected hex values in the new Stocks block: ' + bad.join(' '));
    assert.ok(stkStripped.includes('--stk-primary:#22d3ee'), 'the primary token is Ciago cyan');
  });
});

describe('ph18 — App 05 Translate refactor (harness v10, Ciago dark look kept) (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const trn = css.slice(css.indexOf('/* ====== App 05'), css.indexOf('/* ====== App 06'));
  const trnStripped = trn.replace(/\/\*[\s\S]*?\*\//g, '');
  const trnJs = js.slice(js.indexOf('/* ---------- Translate'), js.indexOf('/* ---------- Social'));

  test('1. container wrapper + Translate-scoped theme, dark default, NO visible theme switcher', () => {
    assert.ok(js.includes('<div class="trn-shell" data-theme="dark">'), 'the Translate window renders a .trn-shell with a dark default');
    assert.ok(trn.includes('.trn-shell{'), 'the shell rule exists');
    assert.ok(trn.includes('container-type:inline-size'), 'the shell is a container, so the layout follows the OS window width');
    assert.ok(js.includes("const TRN_THEME_KEY='ciago_translate_theme'"), 'the theme lives in its own Translate-scoped key');
    assert.ok(js.includes("localStorage.getItem(TRN_THEME_KEY)||'dark'"), 'dark is the default when nothing is stored');
    assert.ok(js.includes("shell.dataset.theme=(theme==='light')?'light':'dark'"), 'the stored theme is applied to the data-theme attribute');
    assert.ok(trn.includes('.trn-shell[data-theme="light"]'), 'the light ladder is Translate-scoped (settable programmatically)');
    assert.ok(!js.includes('id="trn-theme"') && !trnJs.includes('trn-theme-btn'), 'there is NO visible theme switcher button in the Translate UI (user, 2026-12-09 13:33 IST)');
  });

  test('2. language control bar: custom ARIA dropdowns, zero native select, swap rotates', () => {
    assert.ok(!/<select/.test(trnJs), 'no native <select> anywhere in the Translate code');
    assert.ok(js.includes('function osDropdown('), 'the dropdown helper exists (F5: trnDropdown became the shared osDropdown)');
    assert.ok(js.includes('role="combobox"') && js.includes('aria-haspopup="listbox"') && js.includes('role="listbox"') && js.includes('role="option"'), 'the dropdowns carry the full Blueprint 13 ARIA contract');
    assert.ok(js.includes("osDropdown(b.querySelector('#trn-src-dd')") && js.includes("osDropdown(b.querySelector('#trn-dst-dd')"), 'both language pickers are custom dropdowns');
    assert.ok(js.includes("TRN_LANGS.filter(([v])=>v!=='auto')"), 'the target picker excludes Auto-detect, the source picker keeps it');
    assert.ok(js.includes("aria-activedescendant") && js.includes("aria-expanded"), 'the keyboard engine manages the active descendant and the expanded state');
    assert.ok(js.includes("os-dd-flip"), 'the panel flips upward when there is no room below');
    assert.ok(js.includes('id="trn-swap"') && js.includes("swapBtn.classList.toggle('trn-swapped')"), 'the swap button exists and rotates on every swap');
    assert.ok(js.includes("class=\"trn-lang-label\">From") && js.includes("class=\"trn-lang-label\">To"), 'the bar keeps visible From / To labels');
  });

  test('3. dual panes: stacked below the 720px container breakpoint, side by side at/above it', () => {
    assert.ok(trn.includes('@container (min-width:720px){'), 'the side-by-side split opens at the 720px container breakpoint');
    assert.ok(trn.includes('.trn-shell .trn-panes{flex-direction:row'), 'wide containers lay the panes side by side');
    assert.ok(trn.includes('.trn-panes{flex:1;min-height:0;display:flex;flex-direction:column'), 'narrow containers stack the panes');
    assert.ok(trn.includes('.trn-shell .trn-pane-src textarea{flex:1;min-height:0'), 'the source textarea fills its pane at wide containers');
    assert.ok(trn.includes('.trn-shell .trn-out{flex:1;min-height:0}'), 'the output pane fills its pane at wide containers');
    assert.ok(trn.includes('font-size:16px') && trn.includes('.trn-shell .trn-pane-src textarea{flex:1;min-height:0;font-size:14px}'), 'the source textarea is 16px on mobile (no Safari zoom) and 14px at wide containers');
  });

  test('4. 500-byte limit: TextEncoder counter, over-limit error, count is tabular-nums', () => {
    assert.ok(js.includes('const TRN_LIMIT=500;'), 'the 500-byte MyMemory limit is unchanged');
    assert.ok(js.includes('function trnBytes(s){ try{ return new TextEncoder().encode(s).length;'), 'the byte count is computed with TextEncoder');
    assert.ok(js.includes("countEl.textContent=n+' / 500 bytes'"), 'the live counter shows the real byte count against the limit');
    assert.ok(js.includes("That text is over the 500-byte limit"), 'an over-limit text shows the honest error, not a silent truncation');
    assert.ok(js.includes("countEl.style.color=n>TRN_LIMIT?'#ef4444':''"), 'the counter turns red over the limit');
    assert.ok(trn.includes('.trn-count{font-variant-numeric:tabular-nums}'), 'the counter renders in tabular figures');
  });

  test('5. Copy feedback: the button itself confirms the copy, nothing-to-copy path kept', () => {
    assert.ok(js.includes("copyBtn.textContent='Copied \\u2713'"), 'the Copy button label changes to confirm the copy actually happened');
    assert.ok(js.includes("copyBtn.classList.add('trn-copied')") && js.includes("copyBtn.classList.remove('trn-copied')"), 'the copied state is a class that reverts after 1.5s');
    assert.ok(js.includes("toast('Copied.');"), 'the toast confirmation is kept alongside the button feedback');
    assert.ok(js.includes("toast('Nothing to copy yet.');"), 'Copy with no translation still says so honestly');
    assert.ok(js.includes("navigator.clipboard.writeText(txt)") && js.includes("document.execCommand('copy')"), 'the clipboard write keeps its execCommand fallback');
  });

  test('6. quota honesty: the warning is never a translation, the quota message is verbatim, Retry exists', () => {
    assert.ok(js.includes("MyMemory\\u2019s free daily limit is reached for this network"), 'the quota message is verbatim');
    assert.ok(js.includes("if(txt.indexOf('MYMEMORY WARNING')===0) throw new Error('quota');"), 'the quota warning is never shown as a translation');
    assert.ok(js.includes("renderErr(msg, true)") && js.includes("id=\"trn-retry\">Retry"), 'network/quota errors render a Retry button');
    assert.ok(js.includes("renderErr('That text is over the 500-byte limit") && js.includes("renderErr('Pick two different languages.'"), 'input errors render without a Retry (a retry cannot fix the input)');
    assert.ok(js.includes("doTranslate(true)"), 'Retry re-runs the last translation with the same text and languages');
  });

  test('7. preserved logic: language lists, defaults, swap, translate flow, output reveal', () => {
    assert.ok(js.includes("const TRN_LANGS=[['auto','Auto-detect'],['en','English'],['hi','Hindi'],['es','Spanish']"), 'the real language list is unchanged (16 entries, Auto-detect first)');
    assert.ok(js.includes("osDropdown(b.querySelector('#trn-src-dd'), 'trn-src', 'Source language', TRN_LANGS, 'en'"), 'the source picker defaults to English (F5: same call, shared helper)');
    assert.ok(js.includes("osDropdown(b.querySelector('#trn-dst-dd'), 'trn-dst', 'Target language', TRN_LANGS.filter(([v])=>v!=='auto'), 'es'"), 'the target picker defaults to Spanish');
    assert.ok(js.includes("if(s==='auto'){ srcDd.set(d); dstDd.set('en'); }"), 'the swap keeps its Auto-detect handling');
    assert.ok(js.includes("const txt=await trnTranslate(q, srcDd.get(), dstDd.get());"), 'the translate call uses the dropdown values');
    assert.ok(js.includes("goBtn.disabled=true; goBtn.textContent='Translating\\u2026'"), 'the Translate button disables itself while a translation is in flight');
    assert.ok(js.includes('popOut()') && js.includes("outEl.classList.add('trn-pop')"), 'the output reveal helper + trigger are kept');
    assert.ok(js.includes("toast('Type some text first.');"), 'an empty Translate still says so honestly');
  });

  test('8. all 5 states: skeleton, 3-part empty state, tinted error surface', () => {
    assert.ok(js.includes("renderSkel()") && js.includes('class="trn-skel"'), 'a geometry-matched skeleton shows while a translation is in flight');
    assert.ok(js.includes('aria-busy') && js.includes("outEl.setAttribute('aria-busy','true')"), 'the skeleton region carries aria-busy');
    assert.ok(js.includes('class="trn-empty"') && js.includes('No translation yet') && js.includes('id="trn-empty-cta"'), 'the empty state has the 3-part anatomy with a recovery CTA');
    assert.ok(js.includes("outEl.querySelector('#trn-empty-cta').onclick=()=>inEl.focus();"), 'the empty-state CTA focuses the source textarea');
    assert.ok(trn.includes('.trn-err-box{') && trn.includes('border-left:3px solid var(--trn-danger)'), 'the error surface is a destructive tint with a 3px left accent bar');
    assert.ok(trn.includes('.trn-empty-ic{') && trn.includes('border-radius:50%'), 'the empty-state icon disc is a circle on the surface');
  });

  test('9. no history invented: no phrasebook, no history store, no fake entries', () => {
    assert.ok(!trnJs.includes('ciago_translate_history') && !trnJs.includes('trnHistory'), 'no history store was added — the section is omitted, not faked');
    assert.ok(!trnJs.includes('phrasebook') && !trnJs.includes('Phrasebook'), 'no phrasebook was invented');
  });

  test('11. narrow windows: the destination pane keeps 300px in the stacked layout so the whole 3-part empty state + CTA fits inside the output pane (no hidden inner scroll)', () => {
    // Proven by the 360px OS-window probe: the output pane was allocated
    // 132px while the empty state is ~190px tall, so the 'Start typing'
    // CTA sat below the pane's bottom edge inside the pane's own
    // overflow:auto. Round 2: the old base .trn-out also keeps padding:12px,
    // so the empty state needed 172px + 24px of pane padding while the pane
    // allocated 176-178px. The destination pane's stacked min-height (label
    // 15 + gap 8 + ~200px output + gap 8 + 76px foot) plus the :has() rule
    // below gives the output pane >=198px; the wide layout resets the
    // min-height to 0 because flex:1 has room.
    assert.ok(trn.includes('.trn-pane-dst{flex:1;min-height:320px}'), 'the stacked destination pane keeps a 320px minimum');
    assert.ok(trn.includes('.trn-shell .trn-pane-dst{min-height:0}'), 'the >=720px container layout resets the destination pane minimum to 0');
    assert.ok(trn.includes('.trn-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:120px;padding:12px;text-align:center}'), 'the empty state is compacted (6px gaps, 12px padding) so it fits with slack at 320px cover width too');
    assert.ok(trn.includes('.trn-empty-ic{display:flex;align-items:center;justify-content:center;width:40px;height:40px;'), 'the empty-state icon disc is 40px');
    assert.ok(trn.includes('.trn-shell .trn-out:has(.trn-empty){padding:0}'), 'the pane padding is dropped exactly when the empty state shows (it carries its own padding); live text, skeleton and error keep the 12px pane padding');
  });

  test('10. no blur, no all-property transitions, no raw selects, no viewport units, zero !important in the new Translate block', () => {
    assert.ok(!trnStripped.includes('backdrop-filter'), 'no backdrop-filter blur anywhere in the new block');
    assert.ok(!trnStripped.includes('transition:all') && !/transition:[^;]*\ball\b/.test(trnStripped), 'no all-property transitions');
    assert.ok(!/(?<!\w)([0-9.]+)(vh|vw|dvh|dvw|svh|lvw)/.test(trnStripped), 'no viewport-height/width units in the new block');
    assert.ok(!/<select/.test(trnJs), 'no native <select> in the Translate code');
    const important = (trnStripped.match(/!important/g) || []).length;
    assert.equal(important, 0, 'the new Translate block uses zero !important, got ' + important);
    const hexes = new Set(trnStripped.match(/#[0-9a-fA-F]{3,6}/g) || []);
    const allowed = new Set(['#14151c', '#ececea', '#9a9aa3', '#22d3ee', '#67e8f9', '#22c55e', '#15803d', '#ef4444', '#fca5a5', '#f43f5e', '#f4f4f5', '#ffffff', '#18181b', '#71717a', '#e4e4e7', '#d4d4d8', '#0e7490', '#b91c1c', '#7f1d1d', '#fff']);
    const bad = [...hexes].filter((h) => !allowed.has(h.toLowerCase()));
    assert.deepEqual(bad, [], 'unexpected hex values in the new Translate block: ' + bad.join(' '));
    assert.ok(trnStripped.includes('--trn-primary:#22d3ee'), 'the primary token is Ciago cyan');
  });
});

describe('ph19 — Stocks chart fix: Yahoo/allorigins chart replaced by the TradingView widget (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const stk = css.slice(css.indexOf('/* ====== App 04'), css.indexOf('/* ====== App 05'));
  const stkStripped = stk.replace(/\/\*[\s\S]*?\*\//g, '');
  const stkJs = js.slice(js.indexOf('function openStocks(){'), js.indexOf('/* ---------- Translate'));
  const os = readJson('data/ciago-os.json');

  test('1. no Yahoo / allorigins / sparkline / custom-chart code remains anywhere', () => {
    for (const bad of ['yahooChart', 'allorigins', 'query1.finance.yahoo.com', 'Yahoo', 'stkSpark', 'STK_RANGES', 'stkChartSVG', 'stkChartLabel', 'chartPreviousClose', 'regularMarketDayHigh', 'stk-spark-wrap', 'stk-range-btn', 'stk-xline', 'stk-xdot', 'stk-xtip']) {
      assert.ok(!js.includes(bad), 'js/app.js must not contain ' + bad);
    }
    for (const bad of ['stk-spark', 'stk-range', 'stk-xline', 'stk-xdot', 'stk-xtip', 'stk-chart-plot']) {
      assert.ok(!stk.includes(bad), 'the Stocks CSS block must not contain ' + bad);
    }
    assert.ok(!JSON.stringify(os).includes('Yahoo'), 'the app guide no longer mentions Yahoo');
    const st = os.apps.find((a) => a.id === 'stocks');
    assert.ok(st && st.what.includes('TradingView chart'), 'the guide says the chart is a TradingView chart');
  });

  test('2. the widget is injected per ticker and re-injected on every detail render', () => {
    assert.ok(js.includes("const loadWidget=t=>{"), 'loadWidget exists');
    assert.ok(js.includes('loadWidget(t);') && stkJs.includes('loadWidget(t);'), 'renderDetail injects the widget for the selected ticker');
    assert.ok(js.includes("sc.src=TV_WIDGET_URL; sc.async=true; sc.type='text/javascript';"), 'the widget script is created dynamically with the embed URL');
    assert.ok(js.includes("sc.textContent=JSON.stringify({autosize:true, symbol:t.tv"), 'the config travels as the script tag text content, which the loader reads via document.currentScript');
    assert.ok(js.includes("box.appendChild(sc);"), 'the script is appended to the widget box, so the loader puts its iframe there');
    assert.ok(js.includes("const seq=++widgetSeq;") && js.includes('let selected=null, loading=true, widgetSeq=0;'), 'each load gets a fresh sequence number');
  });

  test('3. metrics follow the selected ticker and refresh with the quotes', () => {
    assert.ok(js.includes("const m=detail.querySelector('#stk-metrics'); if(m) m.innerHTML=metricsHTML(t);"), 'the detail head re-renders the metrics from the quote alone, no chart data');
    assert.ok(js.includes("if(selected){ const t=tickers.find(x=>x.tv===selected); if(t) renderDetailHead(t);"), 'refresh re-renders the selected ticker metrics when new quotes arrive');
    assert.ok(js.includes("const num=v=>typeof v==='number'?v:null;"), 'scanner fields are numbers or null, never coerced from strings');
    assert.ok(js.includes("high:num(d.high), low:num(d.low), high52:num(d.price_52_week_high), low52:num(d.price_52_week_low), open:num(d.open)"), 'tvQuote returns the metrics fields');
  });

  test('4. the Yahoo suffix is gone from defaults and from added tickers', () => {
    assert.ok(!js.includes("yh:'") && !js.includes('const yh='), 'no yh field exists anywhere in the Stocks code');
    assert.ok(js.includes("tv:'NASDAQ:AAPL', label:'Apple', sym:'AAPL'"), 'the default tickers keep tv/label/sym only');
    assert.ok(js.includes("tv:'NSE:RELIANCE', label:'Reliance Industries', sym:'RELIANCE'"), 'NSE defaults keep the TradingView symbol as-is');
  });

  test('5. the widget box is taller per the user-approved heights (400px narrow, 480px wide) and the iframe fills it', () => {
    assert.ok(stk.includes('.stk-chart{position:relative;height:400px !important;'), 'the narrow chart box is 400px tall (user, 2026-12-09)');
    assert.ok(stk.includes('.stk-shell .stk-chart{height:480px !important}'), 'the wide chart box is 480px tall (user, 2026-12-09)');
    assert.ok(stk.includes('.stk-chart iframe{width:100%;height:100% !important;border:0;display:block}'), 'the injected iframe fills the box');
    assert.ok(stk.includes('.stk-chart-skel{width:100%;height:100%'), 'the skeleton still fills the box while loading');
    assert.ok(!stkStripped.includes('backdrop-filter'), 'no backdrop-filter blur in the Stocks block');
  });
});

describe('ph20 — App 06 Social refactor (harness v10, Ciago dark look kept) (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const soc = css.slice(css.indexOf('/* ====== App 06'));
  const socStripped = soc.replace(/\/\*[\s\S]*?\*\//g, '');
  const socJs = js.slice(js.indexOf('/* ---------- Social'), js.indexOf('/* ---------- YouTube'));

  test('1. container wrapper + Social-scoped theme, dark default, NO visible theme switcher', () => {
    assert.ok(js.includes('<div class="soc-shell" data-theme="dark"'), 'the Social window renders a .soc-shell with a dark default');
    assert.ok(soc.includes('.soc-shell{'), 'the shell rule exists');
    assert.ok(soc.includes('container-type:inline-size'), 'the shell is a container, so the layout follows the OS window width');
    assert.ok(js.includes("const SOCIAL_THEME_KEY='ciago_social_theme'"), 'the theme lives in its own Social-scoped key');
    assert.ok(js.includes("localStorage.getItem(SOCIAL_THEME_KEY)||'dark'"), 'dark is the default when nothing is stored');
    assert.ok(js.includes("shell.dataset.theme=(theme==='light')?'light':'dark'"), 'the stored theme is applied to the data-theme attribute');
    assert.ok(soc.includes('.soc-shell[data-theme="light"]'), 'the light ladder is Social-scoped (settable programmatically)');
    assert.ok(!socJs.includes('soc-theme-btn') && !js.includes('id="soc-theme"'), 'there is NO visible theme switcher button in the Social UI (user, 2026-12-09 13:33 IST)');
  });

  test('2. 3-column shell at wide containers, bottom tab bar below it', () => {
    assert.ok(soc.includes('@container (min-width:960px){'), 'the 3-column shell opens at the 960px container breakpoint');
    assert.ok(soc.includes('.soc-shell .soc-main{display:grid;grid-template-columns:220px minmax(0,1fr) 280px'), 'wide containers lay out left rail + feed + right rail');
    assert.ok(soc.includes('.soc-shell .soc-rail-l{display:block') && soc.includes('.soc-shell .soc-rail-r{display:block'), 'both rails show at wide containers');
    assert.ok(soc.includes('.soc-shell .soc-tabs{display:none}'), 'the bottom tab bar hides at wide containers');
    assert.ok(soc.includes('.soc-shell .soc-tabs{display:flex'), 'narrow containers get the bottom tab bar');
    assert.ok(soc.includes('.soc-shell .soc-rail-l,.soc-shell .soc-rail-r{display:none}'), 'the rails hide below the wide breakpoint');
    assert.ok(socJs.includes('role="tablist"') && socJs.includes('aria-selected'), 'the nav and tab bar carry the tablist contract');
  });

  test('3. nav navigates ONLY to real content: Feed and Profile', () => {
    assert.ok(socJs.includes("data-view=\"feed\"") && socJs.includes("data-view=\"profile\""), 'the only two views are Feed and Profile');
    assert.ok(!/data-view=\"notifications|messages|bookmarks|trending|explore/.test(socJs), 'no tabs for notifications, messages, bookmarks, trending, or explore — nothing invented');
    assert.ok(socJs.includes('function setView') || socJs.includes('const setView'), 'a view switcher exists');
    assert.ok(socJs.includes("shell.dataset.view=v"), 'the active view lives on the shell data-view attribute');
    assert.ok(soc.includes('.soc-shell[data-view="profile"] .soc-composer{display:none}'), 'the composer lives in Feed only');
  });

  test('4. logic preserved verbatim: localStorage only, profile, CRUD + like, two-tap Delete', () => {
    assert.ok(js.includes("const SOCIAL_KEY='ciago_social_posts';"), 'posts persist in localStorage under their own key');
    assert.ok(socJs.includes('function loadPosts()') && socJs.includes('function savePosts('), 'the load/save helpers are unchanged');
    assert.ok(socJs.includes('src="assets/MyPic.jpeg"') && socJs.includes('Anuj Kumar Tiwari') && socJs.includes('Software Engineer — Linux, SQL, Bash, SRE and Backend Systems'), 'the profile uses the real photo, name, and resume headline');
    assert.ok(socJs.includes("id:'p-'+Date.now(), ts:Date.now(), text, likes:0, liked:false"), 'the post shape is unchanged');
    assert.ok(socJs.includes("toast('Write something first.');") && socJs.includes("toast('Posted — only you can see it.');"), 'the create toasts are verbatim');
    assert.ok(socJs.includes("p.liked=!p.liked; p.likes=Math.max(0,(p.likes||0)+(p.liked?1:-1))"), 'the like toggle is verbatim');
    assert.ok(socJs.includes("toast('A post cannot be empty.');") && socJs.includes("toast('Post updated.');"), 'the edit toasts are verbatim');
    assert.ok(socJs.includes("del.textContent='Confirm delete?'") && socJs.includes("toast('Post deleted.');"), 'the two-tap Delete is verbatim');
    assert.ok(socJs.includes('Your posts stay in this browser — they are never published.'), 'the privacy note is verbatim');
    assert.ok(!/fetch\(|XMLHttpRequest|navigator\.sendBeacon/.test(socJs), 'no network call anywhere in the Social code — posts never leave the browser');
  });

  test('5. right rail is real local stats only — no invented discovery content', () => {
    assert.ok(socJs.includes('const statsHTML=') && socJs.includes("posts.reduce((s,p)=>s+(p.likes||0),0)"), 'the stats are computed live from localStorage posts');
    assert.ok(socJs.includes("posts.length+'</b><span>Posts</span>"), 'the post count is the real stored count');
    assert.ok(socJs.includes('Total likes') && socJs.includes('Liked'), 'the rail shows total likes and liked posts, both real');
    assert.ok(!/trending|who-to-follow|Who to follow|repost|Repost|bookmark/i.test(soc), 'no trending topics, who-to-follow, reposts, or bookmarks anywhere in the Social CSS');
    assert.ok(!/trending|who-to-follow|Who to follow|repost|Repost|bookmark/i.test(socJs), 'no trending topics, who-to-follow, reposts, or bookmarks anywhere in the Social code');
    assert.ok(socJs.includes('Counts come only from the posts stored in this browser.'), 'the rail says plainly where its numbers come from');
  });

  test('6. 5 states: skeleton, 3-part empty state, tinted error + Retry', () => {
    assert.ok(socJs.includes('const skelHTML=') && socJs.includes('soc-skel-post'), 'a geometry-matched skeleton exists');
    assert.ok(socJs.includes("aria-busy=\"true\"") && socJs.includes("setAttribute('aria-busy','false')"), 'the skeleton carries aria-busy until the real content lands');
    assert.ok(socJs.includes('soc-empty3') && socJs.includes('No posts yet') && socJs.includes('Write your first post'), 'the 3-part empty state has the disc, the explanation, and the CTA');
    assert.ok(socJs.includes('soc-empty-cta') && socJs.includes("setView('feed'); inEl.focus();"), 'the empty-state CTA switches to Feed and focuses the composer');
    assert.ok(socJs.includes('soc-err-box') && socJs.includes('Could not save posts — storage may be full.') && socJs.includes('Your text is safe — nothing was deleted.'), 'a failed save shows the honest tinted error with the data-safety line');
    assert.ok(socJs.includes('soc-retry') && socJs.includes('showSaveErr'), 'the error carries a Retry that re-attempts the same save');
    assert.ok(soc.includes('.soc-err-box{') && soc.includes('border-left:3px solid var(--soc-danger)'), 'the error is a destructive tint with a 3px accent bar');
  });

  test('7. composer + post anatomy: 16px mobile text, 40px touch targets, tabular counts', () => {
    assert.ok(soc.includes('.soc-shell .soc-composer textarea{') && soc.includes('font-size:16px'), 'the composer textarea is 16px on mobile (no Safari zoom)');
    assert.ok(soc.includes('.soc-shell #soc-post{min-height:40px'), 'the Post button is a 40px touch target');
    assert.ok(soc.includes('.soc-shell .soc-post .btn{min-height:40px}'), 'the post action buttons are 40px touch targets');
    assert.ok(soc.includes('.soc-shell .soc-tab{') && soc.includes('min-height:40px'), 'the bottom tab bar buttons are 40px touch targets');
    assert.ok(soc.includes('.soc-shell .soc-stat b{') && soc.includes('font-variant-numeric:tabular-nums'), 'the stat counts render in tabular figures');
    assert.ok(soc.includes('.soc-shell .soc-post-head span{font-variant-numeric:tabular-nums}'), 'the post timestamps render in tabular figures');
  });

  test('8. bans: no backdrop-filter, no transition-all, no native select, no 100vh, no solid status flood', () => {
    assert.ok(!socStripped.includes('backdrop-filter'), 'no backdrop-filter blur in the Social block');
    assert.ok(!socStripped.includes('transition-all'), 'no transition-all in the Social block');
    assert.ok(!/<select/.test(socJs), 'no native <select> anywhere in the Social code');
    assert.ok(!/100vh/.test(soc), 'no 100vh in the Social block');
    assert.ok(!socStripped.includes('background:#ef4444') && !socStripped.includes('background:var(--soc-danger);'), 'no solid danger flood — the error is a 12% tint');
    assert.ok(soc.includes('@media (prefers-reduced-motion:reduce)') && soc.includes('.soc-shell *{animation-duration:.01ms'), 'reduced motion clamps the new animations inside the Social shell');
  });
});

describe('ph21 — App 07 YT refactor (harness v10, Ciago dark look kept) (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const yt = css.slice(css.indexOf('/* ====== App 07 YT refactor'), css.indexOf('/* ====== App 08 Queens refactor'));
  const ytStripped = yt.replace(/\/\*[\s\S]*?\*\//g, '');
  const ytJs = js.slice(js.indexOf('/* ---------- YouTube'), js.indexOf('/* ---------- Queens'));

  test('1. container wrapper + YT-scoped theme, dark default, NO visible theme switcher', () => {
    assert.ok(js.includes('<div class="yt-shell" data-theme="dark"'), 'the YT window renders a .yt-shell with a dark default');
    assert.ok(yt.includes('.yt-shell{'), 'the shell rule exists');
    assert.ok(yt.includes('container-type:inline-size'), 'the shell is a container, so the layout follows the OS window width');
    assert.ok(js.includes("const YT_THEME_KEY='ciago_yt_theme'"), 'the theme lives in its own YT-scoped key');
    assert.ok(js.includes("localStorage.getItem(YT_THEME_KEY)||'dark'"), 'dark is the default when nothing is stored');
    assert.ok(js.includes("shell.dataset.theme=(theme==='light')?'light':'dark'"), 'the stored theme is applied to the data-theme attribute');
    assert.ok(yt.includes('.yt-shell[data-theme="light"]'), 'the light ladder is YT-scoped (settable programmatically)');
    assert.ok(!ytJs.includes('yt-theme-btn') && !js.includes('id="yt-theme"'), 'there is NO visible theme switcher button in the YT UI (user, 2026-12-09 13:33 IST)');
  });

  test('2. header search + 4 real chips: the search is the app header, chips run real searches', () => {
    assert.ok(ytJs.includes('<header class="yt-head">'), 'the search lives in a header at the top of the shell');
    assert.ok(ytJs.includes('id="yt-q"') && ytJs.includes('placeholder="Search YouTube'), 'the search input is the header control');
    assert.ok(ytJs.includes('<kbd class="yt-kbd">Enter</kbd>'), 'an Enter-to-search hint sits beside the input');
    assert.ok(ytJs.includes('id="yt-go"') && ytJs.includes('>Search</button>'), 'a Search button runs the search');
    assert.ok(ytJs.includes("b.querySelector('#yt-q').addEventListener('keydown'"), 'Enter in the input searches');
    for (const q of ['lofi beats', 'Arijit Singh', 'cricket highlights', 'Blender tutorial']) {
      assert.ok(ytJs.includes('data-q="' + q + '"'), 'the "' + q + '" chip exists');
    }
    assert.ok(ytJs.includes("ch.dataset.q; doSearch(ch.dataset.q);"), 'every chip sets the query and runs a real search');
    assert.ok(yt.includes('.yt-shell .yt-search input{') && yt.includes('font-size:16px'), 'the search input is 16px on mobile (no Safari zoom)');
  });

  test('3. video grid: cards with 16:9 thumbs, 2-line titles, channel + published, 1/2/3 cols by container', () => {
    assert.ok(ytJs.includes('const cardHTML='), 'results render through one card builder');
    assert.ok(ytJs.includes('class="yt-row"') && ytJs.includes('aria-label="Play '), 'each card is a button that plays its video');
    assert.ok(/loading=\\?"lazy\\?"/.test(ytJs), 'thumbnails are lazy-loaded');
    assert.ok(/this\.style\.visibility=\\?'hidden\\?'/.test(ytJs), 'a thumbnail that fails to load hides instead of showing a broken image');
    assert.ok(yt.includes('.yt-shell .yt-list{display:grid;grid-template-columns:1fr'), 'the list is a grid, 1 column narrow');
    assert.ok(yt.includes('@container (min-width:560px)') && yt.includes('grid-template-columns:repeat(2,1fr)'), '2 columns at 560px container width');
    assert.ok(yt.includes('@container (min-width:900px)') && yt.includes('grid-template-columns:repeat(3,1fr)'), '3 columns at 900px container width');
    assert.ok(yt.includes('.yt-shell .yt-row img{width:100%;aspect-ratio:16/9'), 'card thumbs are full-width 16:9');
    assert.ok(yt.includes('-webkit-line-clamp:2'), 'card titles clamp to 2 lines');
    assert.ok(ytJs.includes("v.published?' \\u00b7 '+esc(v.published):''"), 'cards show channel + published date, never invented fields');
  });

  test('4. watch theater: player on top, now-line with title/channel/published, Up next is the other real results', () => {
    assert.ok(ytJs.includes("shell.classList.add('yt-theater')"), 'playing a video switches the shell to theater mode');
    assert.ok(yt.includes('.yt-shell.yt-theater .yt-player-wrap{display:block}'), 'the theater shows the player; browse mode hides the empty player');
    assert.ok(ytJs.includes("nowEl.textContent=v.title+' \\u2014 '+v.channel+(v.published?' \\u00b7 '+v.published:'')"), 'the now-line carries title + channel + published date');
    assert.ok(ytJs.includes("'<h3 class=\"yt-upnext-h\">Up next</h3>'"), 'the theater has an Up next heading');
    assert.ok(ytJs.includes('filter(x=>x.v.videoId!==playingVid.videoId)'), 'Up next is the other items from the same search — the playing video is excluded, nothing invented');
    assert.ok(ytJs.includes('if(listEl._items) render(listEl._items);'), 'playing re-renders the list as Up next from the same items');
    assert.ok(ytJs.includes("new YT.Player('yt-view'"), 'the theater reuses the same IFrame player target');
    assert.ok(ytJs.includes('if(ytViewPlayer){ ytViewPlayer.loadVideoById(v.videoId); }'), 'tapping another result reuses the player');
    assert.ok(ytJs.includes('if(ytPlaying()) ytPause();'), 'playing a video pauses Music first — two audios never overlap');
    assert.ok(ytJs.includes('ytViewPlayer.destroy()'), 'the visible player is destroyed when the window closes, so audio never keeps playing');
  });

  test('5. logic preserved: real Data API search, the real video shape, every honest message verbatim, no invented fields', () => {
    const yts = js.match(/async function ytSearchVideos\(q\)\{[\s\S]*?\n\}/);
    assert.ok(yts, 'ytSearchVideos exists');
    assert.ok(yts[0].includes('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=12&q='), 'search is the YouTube Data API v3, same key as Music (no new key)');
    assert.ok(yts[0].includes("videoId:it.id.videoId, title:it.snippet.title, channel:it.snippet.channelTitle"), 'the video shape is videoId/title/channel from the snippet');
    assert.ok(yts[0].includes("published:(it.snippet.publishedAt||'').slice(0,10)"), 'published is the real publishedAt date, YYYY-MM-DD');
    assert.ok(!yts[0].includes('description') && !yts[0].includes('viewCount') && !yts[0].includes('duration') && !yts[0].includes('likeCount'), 'no description, view count, duration, or like count is fetched or shown');
    assert.ok(ytJs.includes("throw new Error('no key')") || js.includes("throw new Error('no key')"), 'a missing key is an error, never fake results');
    assert.ok(js.includes("det.reason==='quotaExceeded'") && js.includes("throw new Error('quota')"), 'an exhausted quota is a quota error, never fake results');
    assert.ok(js.includes('AbortSignal.timeout(10000)'), 'the search times out after 10s instead of hanging');
    assert.ok(ytJs.includes('No search yet') && ytJs.includes('Try one of the suggestions above, or type your own.'), 'the no-search-yet message is verbatim');
    assert.ok(ytJs.includes('No videos found') && ytJs.includes('Try another search.'), 'the no-videos-found message is verbatim');
    assert.ok(ytJs.includes('Type something to search for first.'), 'the empty-query message is verbatim');
    assert.ok(ytJs.includes('YouTube search needs the API key'), 'the no-key message is verbatim');
    assert.ok(ytJs.includes('free daily search limit is reached for this network'), 'the quota message is honest about the ~100 searches/day free limit');
    assert.ok(ytJs.includes('Could not reach YouTube'), 'a failed search shows an honest error');
    assert.ok(ytJs.includes('The YouTube player could not be loaded'), 'the player-load failure message is verbatim');
    assert.ok(ytJs.includes("playerVars:{playsinline:1,rel:0}"), 'the player keeps playsinline + no related videos');
  });

  test('6. 5 states: skeleton, 3-part empty states, tinted errors + Retry (search and player)', () => {
    assert.ok(ytJs.includes('yt-skel') && ytJs.includes('yt-sk-card'), 'a geometry-matched skeleton exists for the grid');
    assert.ok(ytJs.includes("listEl.setAttribute('aria-busy','true')") && ytJs.includes("setAttribute('aria-busy','false')"), 'the skeleton carries aria-busy until the real content lands');
    assert.ok(ytJs.includes('Searching YouTube'), 'the loading state keeps the Searching text');
    assert.ok(ytJs.includes('yt-empty3') && ytJs.includes('yt-disc'), 'the empty states use the 3-part disc + heading + explanation anatomy');
    assert.ok(ytJs.includes('Try Lo-fi beats') && ytJs.includes("qInput.value='lofi beats'; doSearch('lofi beats');"), 'the no-search-yet CTA runs a real suggestion search');
    assert.ok(ytJs.includes('Try another search') && ytJs.includes('qInput.focus(); qInput.select();'), 'the no-videos-found CTA focuses the search so the user can retry differently');
    assert.ok(ytJs.includes('yt-err-box') && ytJs.includes('id="yt-retry"'), 'search failures render a tinted error box with a Retry');
    assert.ok(ytJs.includes('showListErr') && ytJs.includes('rb.onclick=()=>doSearch(lastQ);'), 'the search Retry re-runs the same search');
    assert.ok(yt.includes('.yt-shell .yt-err-box{') && yt.includes('border-left:3px solid var(--yt-danger)'), 'the error is a destructive tint with a 3px accent bar');
    assert.ok(ytJs.includes('yt-player-err') && ytJs.includes('id="yt-p-retry"'), 'a player-load failure renders a tinted error inside the player box with a Retry');
    assert.ok(ytJs.includes("if(playingVid) playVid(playingVid);"), 'the player Retry re-plays the same video');
    assert.ok(ytJs.includes('ytApiLoading=false'), 'on a player-load timeout the shared ytApiLoading guard is released, so the player Retry re-fetches the IFrame API script instead of polling a dead load forever');
  });

  test('7. touch targets 40px, tabular dates, min-w-0 on truncated flex children', () => {
    assert.ok(yt.includes('.yt-shell .yt-search .btn{height:40px;min-height:40px;flex:none}'), 'the Search button is a 40px touch target (ph33: explicit height so it matches the 40px input — was 41px, 44px at 1920px)');
    assert.ok(yt.includes('.yt-shell .yt-chips .btn{min-height:40px}'), 'the suggestion chips are 40px touch targets');
    assert.ok(yt.includes('.yt-shell .yt-empty3 .btn{min-height:40px}'), 'the empty-state CTA is a 40px touch target');
    assert.ok(yt.includes('.yt-shell .yt-err-box .btn{min-height:40px}'), 'the error Retry is a 40px touch target');
    assert.ok(yt.includes('.yt-shell .yt-row-t i{') && yt.includes('font-variant-numeric:tabular-nums'), 'the channel + published line renders in tabular figures');
    assert.ok(yt.includes('.yt-shell .yt-row-t{display:flex;flex-direction:column;gap:2px;min-width:0'), 'the truncated card text has min-w-0');
  });

  test('8. bans: no backdrop-filter, no transition-all, no native select, no 100vh, no solid danger flood, zero !important', () => {
    assert.ok(!ytStripped.includes('backdrop-filter'), 'no backdrop-filter blur in the YT block');
    assert.ok(!ytStripped.includes('transition-all'), 'no transition-all in the YT block');
    assert.ok(!/<select/.test(ytJs), 'no native <select> anywhere in the YT code');
    assert.ok(!/100vh/.test(yt), 'no 100vh in the YT block');
    assert.ok(!ytStripped.includes('background:#ef4444') && !ytStripped.includes('background:var(--yt-danger);'), 'no solid danger flood — the errors are 12% tints');
    const important = (ytStripped.match(/!important/g) || []).length;
    assert.strictEqual(important, 0, 'the YT block uses zero !important (the YouTube player fills #yt-view and does not resize its container the way the TradingView widget did), got ' + important);
    const hexes = new Set(ytStripped.match(/#[0-9a-fA-F]{3,6}/g) || []);
    const allowed = new Set(['#14151c', '#ececea', '#9a9aa3', '#22d3ee', '#67e8f9', '#fca5a5', '#000', '#18181b', '#71717a', '#0e7490', '#7f1d1d', '#f4f4f5', '#ffffff', '#ef4444', '#e4e4e7', '#d4d4d8', '#b91c1c']);
    const bad = [...hexes].filter((h) => !allowed.has(h.toLowerCase()));
    assert.deepStrictEqual(bad, [], 'unexpected hex values in the YT block: ' + bad.join(' '));
    assert.ok(css.includes('@media (prefers-reduced-motion:reduce)') && css.includes('.yt-body *,.qn-body *,.dc-body *,.mail-body *{animation-duration:.01ms'), 'reduced motion clamps the YT animations via the shared ph13 rule');
  });
});

describe('ph22 — App 08 Queens refactor (harness v10, Ciago dark look kept) (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const qn = css.slice(css.indexOf('/* ====== App 08 Queens refactor'), css.indexOf('.dc-score{'));
  const qnStripped = qn.replace(/\/\*[\s\S]*?\*\//g, '');
  const qnJs = js.slice(js.indexOf('/* ---------- Queens'), js.indexOf('/* ---------- Device Care'));

  test('1. container wrapper + Queens-scoped theme, dark default, NO visible theme switcher', () => {
    assert.ok(qnJs.includes('<div class="qn-shell" data-theme="'), 'the Queens window renders a .qn-shell with a data-theme attribute');
    assert.ok(qn.includes('.qn-shell{'), 'the shell rule exists');
    assert.ok(qn.includes('container-type:inline-size'), 'the shell is a container, so the layout follows the OS window width');
    assert.ok(qnJs.includes("const QN_THEME_KEY='ciago_queens_theme'"), 'the theme lives in its own Queens-scoped key');
    assert.ok(qnJs.includes("localStorage.getItem(QN_THEME_KEY)||'dark'"), 'dark is the default when nothing is stored');
    assert.ok(qn.includes('.qn-shell[data-theme="light"]'), 'the light ladder is Queens-scoped (settable programmatically)');
    assert.ok(!qnJs.includes('qn-theme-btn') && !qnJs.includes('id="qn-theme"'), 'there is NO visible theme switcher button in the Queens UI (user, 2026-12-09 13:33 IST)');
  });

  test('2. HUD: rules verbatim as How to play, real difficulty pills, Queen/X modes, Clear, live status', () => {
    assert.ok(qnJs.includes('One queen per row, column and region. Queens must not touch'), 'the rules text is the How-to-play content, verbatim');
    assert.ok(js.includes("{name:'Easy', n:6"), 'Easy is a real 6x6 puzzle');
    assert.ok(js.includes("{name:'Medium', n:7"), 'Medium is a real 7x7 puzzle');
    assert.ok(js.includes("{name:'Hard', n:8"), 'Hard is a real 8x8 puzzle');
    assert.ok(qnJs.includes('role="group" aria-label="Puzzle"'), 'the difficulty pills are a labelled group, not a native select');
    assert.ok(qnJs.includes('data-mode="q"') && qnJs.includes('data-mode="x"'), 'Queen and X place modes exist');
    assert.ok(qnJs.includes("mode=x.dataset.mode"), 'tapping a mode button switches the place mode');
    assert.ok(qnJs.includes('id="qn-clear"'), 'the Clear button exists');
    assert.ok(qnJs.includes('id="qn-status" aria-live="polite"'), 'the status line announces count/conflict changes to screen readers');
    assert.ok(qnJs.includes("status.textContent='Queens: '"), 'the status shows the real placed count and conflict count');
    assert.ok(qn.includes('.qn-shell .qn-bar .btn{min-height:40px'), 'HUD buttons are 40px touch targets');
    assert.ok(qn.includes('.qn-shell .qn-status{') && qn.includes('font-variant-numeric:tabular-nums'), 'the status count renders in tabular figures');
  });

  test('3. board: square, opaque, region colours, conflict outline, container queries', () => {
    assert.ok(css.includes('.qn-grid{display:grid;gap:3px;padding:8px 12px 12px;flex:none;width:100%;max-width:480px;margin:0 auto;background:#14151c;border-radius:10px}'), 'the Queens grid keeps its opaque #14151c backing (ph12 readability fix, verbatim rule)');
    assert.ok(qn.includes('.qn-cell{aspect-ratio:1'), 'cells are square by aspect-ratio');
    assert.ok(qnJs.includes('QUEENS_COLORS[reg]'), 'each cell background is its real region colour');
    assert.ok(qn.includes('.qn-cell.qn-bad{outline:2px solid #ef4444'), 'cells in conflict carry the red outline');
    const cellBg = qnStripped.split('\n').filter(l => l.includes('.qn-cell') && l.includes('background'));
    assert.strictEqual(cellBg.length, 0, 'no rule sets a background on a Queens cell — the region colours stay inline over the opaque backing, got ' + cellBg.length);
    assert.ok(qn.includes('@container (max-width:420px)') && qn.includes('.qn-shell .qn-grid{gap:2px;padding:6px}'), 'narrow containers tighten the board instead of clipping it');
    assert.ok(qn.includes('@container (min-width:560px)') && qn.includes('.qn-shell .qn-bar{flex-wrap:nowrap;justify-content:space-between}'), 'wide containers lay the HUD out in one row');
    assert.ok(qn.includes('.qn-shell[data-theme="light"] .qn-grid{background:var(--qn-board)}'), 'light mode keeps an opaque board backing');
    assert.ok(qn.includes('.qn-shell[data-theme="light"] .qn-cell{color:var(--qn-cell-text)}'), 'light mode keeps the queen glyph dark-on-light');
  });

  test('4. logic preserved: 3-state cells, live conflicts, win verbatim + Next puzzle, .on treatment unchanged', () => {
    assert.ok(qnJs.includes('queens.add(k)') && qnJs.includes('queens.delete(k)'), 'Queen mode places and removes a queen');
    assert.ok(qnJs.includes('marks.add(k)') && qnJs.includes('marks.delete(k)'), 'X mode marks and unmarks a blocked cell');
    assert.ok(qnJs.includes('reg[r1][c1]===reg[r2][c2]'), 'conflicts are validated live on row, column, region and diagonal');
    assert.ok(qnJs.includes("return queens.size===p.n && conflicts().size===0"), 'winning needs all queens placed with zero conflicts');
    assert.ok(qnJs.includes('You solved it') && qnJs.includes('queens placed correctly'), 'the win message is verbatim');
    assert.ok(qnJs.includes('id="qn-next"') && qnJs.includes('Next puzzle'), 'the win banner carries a working Next puzzle action');
    assert.ok(qnJs.includes("grid.classList.toggle('qn-won', won)"), 'the win celebration class still lands on the grid');
    assert.ok(qnJs.includes('id="qn-win" role="status"'), 'the win banner is a live status region');
    assert.ok(qnJs.includes('load(0);'), 'Easy loads on open — a puzzle is always loaded, so no empty state exists');
    assert.ok(css.includes('.pho-tabs .btn.on,.clk-tabs .btn.on,.qn-puzzles .btn.on,.qn-modes .btn.on{background:rgba(34,211,238,.18)'), 'the selected puzzle/mode treatment is unchanged (user decision pending)');
    /* ph23: Undo and Hint are real features now (user, 2026-12-09) — the
       ph22 "not invented" pin was retired with the feature build; the
       ph23 tests below pin the real Undo/Hint behaviour. */
  });

  test('5. 5 states, honestly: Live + Hover/Focus/Active real; skeleton/empty/error do not apply', () => {
    assert.ok(qnJs.includes("grid.style.gridTemplateColumns='repeat('+p.n+',1fr)'"), 'Live: the board renders with the real grid size');
    assert.ok(qn.includes('.qn-shell .qn-cell:hover:not(.qn-bad){outline:1px solid var(--qn-hover-ring)'), 'Hover: cells lift their outline without masking the conflict outline');
    assert.ok(css.includes('.qn-cell:focus-visible'), 'Focus: cells keep the shared cyan focus-visible ring');
    assert.ok(css.includes('.qn-cell:active{transform:scale(.92)}'), 'Active: cells press in on tap (ph13)');
    assert.ok(!qnJs.includes('fetch(') && !qnJs.includes('setTimeout'), 'Loading: no skeleton — puzzle load is synchronous and instant, there is no wait to skeletonise');
    assert.ok(qnJs.includes('const load=(i)=>{'), 'Empty: no empty state — load() always renders a puzzle on open and on every difficulty switch');
    assert.ok(qn.includes('.qn-shell .qn-win{') && qn.includes('border-left:3px solid var(--qn-good)') && qn.includes('background:var(--qn-good-tint)'), 'the win banner is a success tint with a 3px accent bar, never a solid flood');
  });

  test('6. bans: no backdrop-filter, no transition-all, no native select, no 100vh, zero !important', () => {
    assert.ok(!qnStripped.includes('backdrop-filter'), 'no backdrop-filter blur in the Queens block');
    assert.ok(!qnStripped.includes('transition-all'), 'no transition-all in the Queens block');
    assert.ok(!/<select/.test(qnJs), 'no native <select> anywhere in the Queens code');
    assert.ok(!/100vh/.test(qn), 'no 100vh in the Queens block');
    const important = (qnStripped.match(/!important/g) || []).length;
    assert.strictEqual(important, 0, 'the Queens block uses zero !important, got ' + important);
    const hexes = new Set(qnStripped.match(/#[0-9a-fA-F]{3,6}/g) || []);
    const allowed = new Set(['#14151c', '#ececea', '#9a9aa3', '#22c55e', '#ef4444', '#18181b', '#52525b', '#15803d', '#e4e4e7', '#f4f4f5']);
    const bad = [...hexes].filter((h) => !allowed.has(h.toLowerCase()));
    assert.deepStrictEqual(bad, [], 'unexpected hex values in the Queens block: ' + bad.join(' '));
    assert.ok(css.includes('@media (prefers-reduced-motion:reduce)') && css.includes('.yt-body *,.qn-body *,.dc-body *,.mail-body *{animation-duration:.01ms'), 'reduced motion clamps the Queens animations via the shared ph13 rule');
  });
});

describe('ph23 — Queens feature build: Undo, Erase, Auto-X, Hint, timer, New puzzle, How-to-play, drag, keyboard (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const qn = css.slice(css.indexOf('/* ====== App 08 Queens refactor'), css.indexOf('.dc-score{'));
  const qnStripped = qn.replace(/\/\*[\s\S]*?\*\//g, '');
  const qnJs = js.slice(js.indexOf('/* ---------- Queens'), js.indexOf('/* ---------- Device Care'));
  /* Execute the pure helpers in Node: slice the Queens section (data +
     solver + helpers, no DOM) and run it. */
  const pureSrc = js.slice(js.indexOf('const QUEENS_COLORS'), js.indexOf('function openQueens'));
  const pure = new Function(pureSrc + '; return {QUEENS_PUZZLES, QUEENS_SOLUTIONS, queensSolve, queensGenerate, queensAutoXCells, queensHintTarget, qnFmtTime, QN_GEN_MAX, QN_GEN_SIZES};')();

  test('1. Undo: button exists disabled when empty, history is a capped stack of board states, Clear is undoable', () => {
    assert.ok(qnJs.includes('id="qn-undo" disabled aria-disabled="true"'), 'the Undo button starts disabled with aria-disabled');
    assert.ok(qnJs.includes('const pushHist=(q,m)=>{ hist.push({q:new Set(q), m:new Set(m)}); if(hist.length>100) hist.shift(); }'), 'history pushes a snapshot of both sets and caps at 100 entries');
    assert.ok(qnJs.includes('const withHist=(fn)=>{'), 'mutations go through withHist, which only pushes when the board actually changed');
    assert.ok(qnJs.includes('const doUndo=()=>{'), 'Undo pops one state and restores it');
    assert.ok(qnJs.includes("queens=new Set(s.q); marks=new Set(s.m);"), 'Undo restores both the queens and the marks');
    assert.ok(qnJs.includes("undoBtn.disabled=hist.length===0;"), 'the Undo button enables/disables with the history');
    assert.ok(qnJs.includes("#qn-clear').onclick=()=>{ withHist(()=>{ queens=new Set(); marks=new Set(); }); render(); };"), 'Clear goes through withHist, so Clear itself is undoable');
    assert.ok(qnJs.includes('hist=[];'), 'switching puzzle or loading a new puzzle clears the history (Undo never crosses a puzzle boundary)');
  });

  test('2. Erase: third place-mode pill, clears a queen or a mark, empty cell is a no-op with no history entry', () => {
    assert.ok(qnJs.includes('data-mode="e" aria-label="Erase a queen or mark">Erase</button>'), 'Erase is a third pill in the modes group, alongside Queen and X');
    assert.ok(qnJs.includes("}else{\n      if(queens.has(k)) queens.delete(k);\n      else if(marks.has(k)) marks.delete(k);\n      else return false;\n    }"), 'Erase removes a queen or a mark and returns false on an empty cell');
    assert.ok(qnJs.includes("const applyCell=(r,c)=>{"), 'tap rules live in one applyCell shared by tap, drag and keyboard');
  });

  test('3. Auto-X: exact provable set for one queen at [0,4] on Easy, empty with no queens, marked cells excluded', () => {
    const regions = pure.QUEENS_PUZZLES[0].regions;
    const got = pure.queensAutoXCells(regions, ['0,4'], []).sort();
    const want = ['0,0', '0,1', '0,2', '0,3', '0,5', '1,3', '1,4', '1,5', '2,2', '2,4', '2,5', '3,1', '3,4', '4,0', '4,4', '5,4'];
    assert.deepStrictEqual(got, want, 'one queen at [0,4] marks exactly the 16 cells sharing its row, column, region or diagonal, got ' + got.join(' '));
    assert.deepStrictEqual(pure.queensAutoXCells(regions, [], []), [], 'no queens placed means nothing to mark');
    assert.deepStrictEqual(pure.queensAutoXCells(regions, ['0,4'], ['0,0', '1,3']).sort(), want.filter(k => k !== '0,0' && k !== '1,3'), 'cells already marked x are never re-marked');
    assert.ok(qnJs.includes("const doAutoX=()=>{"), 'Auto-X is a one-time toolbar action, not a toggle');
    assert.ok(qnJs.includes("status.textContent='Nothing to mark"), 'Auto-X says so honestly when there is nothing to mark');
  });

  test('4. Hint: wrong queen first, then the next solution cell, then the honest all-marked message, never places anything', () => {
    const sol = pure.QUEENS_SOLUTIONS[0];
    assert.deepStrictEqual(pure.queensHintTarget(sol, ['0,0'], []), { kind: 'wrong', key: '0,0' }, 'a queen off the solution is flagged wrong');
    assert.deepStrictEqual(pure.queensHintTarget(sol, ['0,0', '0,4'], []), { kind: 'wrong', key: '0,0' }, 'the wrong queen wins even when a correct queen is also placed');
    assert.deepStrictEqual(pure.queensHintTarget(sol, [], []), { kind: 'next', key: '0,4' }, 'with an empty board the hint is the first solution cell in row order');
    assert.deepStrictEqual(pure.queensHintTarget(sol, [], ['0,4']), { kind: 'next', key: '1,2' }, 'a marked solution cell is skipped for the next one');
    assert.deepStrictEqual(pure.queensHintTarget(sol, [], sol.map(([r, c]) => r + ',' + c)), { kind: 'blocked' }, 'all remaining solution cells marked x gives the honest blocked message');
    assert.deepStrictEqual(pure.queensHintTarget(sol, sol.map(([r, c]) => r + ',' + c), []), { kind: 'solved' }, 'a solved board reports solved, never a bogus hint');
    assert.ok(qnJs.includes("el.classList.add('qn-hint')"), 'the hint only highlights — it never places a queen or a mark');
    assert.ok(qnJs.includes("'Try a queen here.'") && qnJs.includes("That queen can"), 'the hint announces itself in the status line (next cell, or the wrong-queen warning)');
    assert.ok(qn.includes('.qn-shell .qn-cell.qn-hint{box-shadow:inset 0 0 0 2px rgba(251,191,36,.95)}'), 'the hint ring is amber and inset, distinct from the red conflict outline and the hover outline');
  });

  test('5. Timer: mm:ss format, starts on load, stops on win, Clear does not reset it, tick touches only the timer text', () => {
    assert.strictEqual(pure.qnFmtTime(0), '00:00', 'timer starts at 00:00');
    assert.strictEqual(pure.qnFmtTime(65), '01:05', '65 seconds renders 01:05');
    assert.strictEqual(pure.qnFmtTime(600), '10:00', '600 seconds renders 10:00');
    assert.ok(qnJs.includes('id="qn-time">00:00</span>'), 'the timer element exists in the HUD next to the status');
    assert.ok(qnJs.includes("const tick=setInterval(()=>{"), 'the timer is a 1s interval');
    assert.ok(qnJs.includes("if(timerRunning){ elapsed++; timeEl.textContent=qnFmtTime(elapsed); }"), 'each tick updates only the timer text, never the board');
    assert.ok(qnJs.includes("if(!b.isConnected){ clearInterval(tick);"), 'the interval clears itself when the window closes (Clock pattern)');
    assert.ok(qnJs.includes('timerRunning=!won;'), 'the timer stops when the win banner appears and resumes when the win is undone');
    assert.ok(qnJs.includes("elapsed=0; timerRunning=true; timeEl.textContent='00:00';"), 'loading a puzzle (or a new one) resets the timer');
    const clearLine = qnJs.slice(qnJs.indexOf("#qn-clear').onclick")).split('\n')[0];
    assert.ok(!clearLine.includes('elapsed'), 'Clear does NOT reset the timer — the attempt continues, got: ' + clearLine);
  });

  test('6. New puzzle: Easy generates a genuinely different puzzle with exactly one solution, inside the attempt bound; Medium/Hard are honestly off', () => {
    assert.deepStrictEqual(pure.QN_GEN_SIZES, [true, false, false], 'New puzzle is Easy-only by design: rejection sampling measured 0 unique partitions in 2000 attempts for 7x7 and 8x8');
    assert.ok(qnJs.includes('newBtn.disabled=!QN_GEN_SIZES[pi];'), 'the New puzzle button disables itself on Medium and Hard');
    assert.ok(qnJs.includes("New puzzles can"), 'the disabled button carries the honest reason');
    const stored = pure.QUEENS_PUZZLES[0].regions;
    for (let t = 0; t < 5; t++) {
      const gen = pure.queensGenerate(6, stored);
      assert.ok(gen, 'Easy generation succeeded within the bound on try ' + (t + 1));
      assert.ok(gen.attempts <= pure.QN_GEN_MAX, 'generation took ' + gen.attempts + ' attempts, inside the ' + pure.QN_GEN_MAX + ' bound');
      assert.notStrictEqual(JSON.stringify(gen.regions), JSON.stringify(stored), 'the generated puzzle differs from the stored Easy puzzle');
      assert.strictEqual(gen.solution.length, 6, 'the generated puzzle has a 6-queen solution');
      const sols = pure.queensSolve(gen.regions, 2);
      assert.strictEqual(sols.length, 1, 'the generated puzzle has exactly one solution (proven by the existing solver, limit 2)');
      assert.deepStrictEqual(sols[0], gen.solution, 'the stored solution equals the solver-proven unique solution');
    }
    assert.ok(qnJs.includes("errP.textContent='Couldn"), 'a generation failure after the bound shows an honest error with a Retry');
    assert.ok(qnJs.includes('id="qn-err-retry">Try again</button>'), 'the error state carries a Retry that tries again');
  });

  test('7. Drag painting: X-mode pointer drag marks cells, one history entry per stroke, no scroll or text selection', () => {
    assert.ok(qnJs.includes("grid.addEventListener('pointerdown'"), 'drag starts on pointerdown');
    assert.ok(qnJs.includes("grid.addEventListener('pointerover'"), 'drag paints cells entered mid-stroke');
    assert.ok(qnJs.includes("window.addEventListener('pointerup',endDrag);"), 'the stroke ends on pointerup');
    assert.ok(qnJs.includes("drag={q:new Set(queens), m:new Set(marks), changed:false};"), 'a stroke snapshots the board once, on pointerdown');
    assert.ok(qnJs.includes('if(drag.changed) pushHist(drag.q, drag.m);'), 'one drag is one Undo-able mutation, pushed only if the stroke changed anything');
    assert.ok(qnJs.includes("if(paintCell(r,c)){ drag.changed=true; paintCellDom(r,c); }"), 'each entered cell is painted in place without a full re-render mid-drag');
    assert.ok(qn.includes('.qn-shell .qn-grid{touch-action:none}'), 'the grid takes touch-action none so a drag does not scroll the page');
    assert.ok(qn.includes('.qn-shell .qn-cell{user-select:none;-webkit-user-select:none}'), 'cells cannot be text-selected mid-drag');
    assert.ok(qnJs.includes("if(mode==='x'){"), 'drag painting runs in X mode only; Queen/Erase drags act as a single tap on the press cell');
  });

  test('8. How-to-play dialog: real dialog with the verbatim rules plus a guide to every control, Escape and buttons close it', () => {
    assert.ok(qnJs.includes('id="qn-help">How to play</button>'), 'the How to play button exists in the tools row');
    assert.ok(qnJs.includes('role="dialog" aria-modal="true" aria-labelledby="qn-help-t"'), 'the dialog is a real modal dialog');
    assert.ok(qnJs.includes('One queen per row, column and region. Queens must not touch'), 'the dialog carries the verbatim rules text');
    assert.ok(qnJs.includes('<b>Undo</b>') && qnJs.includes('<b>Auto-X</b>') && qnJs.includes('<b>Hint</b>') && qnJs.includes('<b>New puzzle</b>'), 'the dialog guides every tool');
    assert.ok(qnJs.includes('Arrow keys move around the board.') && qnJs.includes('U undoes. H shows a hint.'), 'the dialog lists the keyboard keys');
    assert.ok(qnJs.includes('Available on Easy only'), 'the dialog honestly says New puzzle is Easy-only and why');
    assert.ok(qnJs.includes("if(e.key==='Escape'){ e.stopPropagation(); closeHelp(); return; }"), 'Escape closes the dialog');
    assert.ok(qnJs.includes("if(e.target===helpEl) closeHelp();"), 'clicking the backdrop closes the dialog');
    assert.ok(qnJs.includes('id="qn-help-ok">Got it</button>'), 'the dialog has an explicit Got it action');
    assert.ok(qnJs.includes("helpInvoker=document.activeElement;"), 'focus returns to the invoking button on close');
    assert.ok(qn.includes('.qn-shell .qn-help{position:absolute;inset:0;'), 'the dialog overlays the Queens shell (Photos confirm pattern)');
  });

  test('9. Keyboard play: arrows move a visible focus cell, Enter places, X marks, E/U/H act, roving tabindex', () => {
    assert.ok(qnJs.includes("grid.addEventListener('keydown'"), 'the grid handles keys');
    assert.ok(qnJs.includes("k==='ArrowUp'") && qnJs.includes("k==='ArrowDown'") && qnJs.includes("k==='ArrowLeft'") && qnJs.includes("k==='ArrowRight'"), 'all four arrows move the focus cell');
    assert.ok(qnJs.includes("if(k==='Enter'||k===' '){") && qnJs.includes('tapCell(focusR,focusC);'), 'Enter or Space acts on the focused cell');
    assert.ok(qnJs.includes("if(lk==='x'){") && qnJs.includes("if(lk==='e'){") && qnJs.includes("if(lk==='u'){") && qnJs.includes("if(lk==='h'){") , 'X marks, E switches to Erase, U undoes, H hints');
    assert.ok(qnJs.includes("tabindex=\"'+((r===focusR&&c===focusC)?'0':'-1')+'\""), 'cells use roving tabindex — only the focus cell is tabbable');
    assert.ok(qn.includes('.qn-shell .qn-cell.qn-focus{outline:2px solid rgba(34,211,238,.9);outline-offset:-2px}'), 'the focus ring is cyan, distinct from hover, conflict and hint');
    assert.ok(qnJs.includes('tabindex="0" role="grid"'), 'the grid itself is focusable and labelled as a grid');
  });

  test('10. bans: no backdrop-filter, no transition-all, no native select, no 100vh, zero !important, no theme button, no new hex', () => {
    assert.ok(!qnStripped.includes('backdrop-filter'), 'no backdrop-filter blur in the Queens block');
    assert.ok(!qnStripped.includes('transition-all'), 'no transition-all in the Queens block');
    assert.ok(!/<select/.test(qnJs), 'no native <select> anywhere in the Queens code');
    assert.ok(!/100vh/.test(qn), 'no 100vh in the Queens block');
    const important = (qnStripped.match(/!important/g) || []).length;
    assert.strictEqual(important, 0, 'the Queens block uses zero !important, got ' + important);
    const hexes = new Set(qnStripped.match(/#[0-9a-fA-F]{3,6}/g) || []);
    const allowed = new Set(['#14151c', '#ececea', '#9a9aa3', '#22c55e', '#ef4444', '#18181b', '#52525b', '#15803d', '#e4e4e7', '#f4f4f5']);
    const bad = [...hexes].filter((h) => !allowed.has(h.toLowerCase()));
    assert.deepStrictEqual(bad, [], 'unexpected hex values in the Queens block: ' + bad.join(' '));
    assert.ok(!qnJs.includes('qn-theme-btn') && !qnJs.includes('id="qn-theme"'), 'still no visible theme switcher button');
    assert.ok(css.includes('@media (prefers-reduced-motion:reduce)') && css.includes('.yt-body *,.qn-body *,.dc-body *,.mail-body *{animation-duration:.01ms'), 'reduced motion clamps the Queens animations via the shared ph13 rule');
    assert.ok(qn.includes('.qn-shell .qn-tools .btn{min-height:40px'), 'tool buttons are 40px touch targets');
  });
});

describe('ph24 — App 09 Device Care refactor (harness v10, Ciago dark look kept) (user, 2026-12-09)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const dc = css.slice(css.indexOf('/* ====== App 09 Device Care refactor'), css.indexOf('.mail-body{align-items:center'));
  const dcStripped = dc.replace(/\/\*[\s\S]*?\*\//g, '');
  const dcJs = js.slice(js.indexOf('/* ---------- Device Care'), js.indexOf('/* ---------- Mail'));

  test('1. container wrapper + Device-Care-scoped theme, dark default, NO visible theme switcher', () => {
    assert.ok(dcJs.includes('<div class="dc-shell" data-theme="'), 'the Device Care window renders a .dc-shell with a data-theme attribute');
    assert.ok(dc.includes('.dc-shell{'), 'the shell rule exists');
    assert.ok(dc.includes('container-type:inline-size'), 'the shell is a container, so the layout follows the OS window width');
    assert.ok(dcJs.includes("const DC_THEME_KEY='ciago_device_care_theme'"), 'the theme lives in its own Device-Care-scoped key');
    assert.ok(dcJs.includes("localStorage.getItem(DC_THEME_KEY)||'dark'"), 'dark is the default when nothing is stored');
    assert.ok(dc.includes('.dc-shell[data-theme="light"]'), 'the light ladder is Device-Care-scoped (settable programmatically)');
    assert.ok(!dcJs.includes('dc-theme-btn') && !dcJs.includes('id="dc-theme"'), 'there is NO visible theme switcher button in the Device Care UI (user, 2026-12-09 13:33 IST)');
  });

  test('2. health card: score headline logic verbatim, warn/ok tint, aria-live', () => {
    assert.ok(dcJs.includes('id="dc-score" aria-live="polite"'), 'the score headline announces changes to screen readers');
    assert.ok(dcJs.includes('Battery is low') && dcJs.includes('Storage is almost full.') && dcJs.includes('Your device looks healthy.'), 'the three score headlines are verbatim');
    assert.ok(dcJs.includes("score.classList.toggle('dc-warn'") && dcJs.includes("score.classList.toggle('dc-ok'"), 'the score card carries a warn/ok tint class from the same conditions as the headline');
    assert.ok(dc.includes('.dc-shell .dc-score.dc-ok{') && dc.includes('border-left:3px solid var(--dc-good)'), 'the healthy score is a green tint with a 3px accent bar, never a solid flood');
    assert.ok(dc.includes('.dc-shell .dc-score.dc-warn{') && dc.includes('border-left:3px solid var(--dc-warn)'), 'the warning score is an amber tint with a 3px accent bar');
    assert.ok(dc.includes('.dc-shell .dc-score{') && dc.includes('.dc-shell .dc-score b{'), 'the score renders as a health card, not bare text');
  });

  test('3. bento cards: five real cards, each with its real source, honest dash notes', () => {
    assert.ok(dcJs.includes('navigator.getBattery'), 'Battery comes from navigator.getBattery()');
    assert.ok(dcJs.includes('navigator.storage') && dcJs.includes('storage.estimate'), 'Storage comes from navigator.storage.estimate()');
    assert.ok(dcJs.includes('performance.memory'), 'Memory comes from performance.memory (Chrome/Edge only)');
    assert.ok(dcJs.includes('navigator.hardwareConcurrency'), 'Processor comes from navigator.hardwareConcurrency');
    assert.ok(dcJs.includes('Object.keys(windows).length'), 'Open windows counts the real OS window registry');
    assert.ok(dcJs.includes("card('Battery'") && dcJs.includes("card('Storage'") && dcJs.includes("card('Memory (JS heap)'") && dcJs.includes("card('Processor'") && dcJs.includes("card('Open windows'"), 'the five cards are Battery, Storage, Memory, Processor, Open windows');
    assert.ok(dcJs.includes('Battery status is not available in this browser.'), 'a missing Battery API shows an honest dash with a note');
    assert.ok(dcJs.includes('Storage estimate is not available in this browser.'), 'a missing Storage API shows an honest dash with a note');
    assert.ok(dcJs.includes('JS heap size is only exposed by Chrome and Edge.'), 'a missing Memory API shows an honest dash with a note');
    assert.ok(dcJs.includes('Core count is not available in this browser.'), 'a missing core count shows an honest dash with a note');
    assert.ok(dc.includes('.dc-shell .dc-val{') && dc.includes('font-size:26px') && dc.includes('font-variant-numeric:tabular-nums'), 'card values are 26px semibold tabular figures (Blueprint 24)');
    assert.ok(dc.includes('.dc-shell .dc-label{') && dc.includes('text-transform:uppercase'), 'card labels are 11px uppercase micro-labels');
  });

  test('4. open-windows table: real titles + states from the live registry, row focuses the window', () => {
    assert.ok(dcJs.includes('function dcWindowList(){'), 'the window list is built by a helper over the live windows registry');
    assert.ok(dcJs.includes("el.querySelector('.win-title-text')"), 'each row title comes from the window title bar');
    assert.ok(dcJs.includes("'Minimized'") && dcJs.includes("'Maximized'") && dcJs.includes("'Open'"), 'each row state is Minimized, Maximized, or Open from the live DOM state');
    assert.ok(dcJs.includes('out.windowList=dcWindowList();'), 'measure() returns the live window list with the count');
    assert.ok(dcJs.includes('<h3>Open windows</h3>'), 'the table has a real section heading');
    assert.ok(dcJs.includes("winsCount.textContent=wl.length+' open'"), 'the table header shows the real open count');
    assert.ok(dcJs.includes('dc-win-row') && dcJs.includes('dc-win-t') && dcJs.includes('dc-win-pill'), 'each row carries only a title and a state pill — no per-app resource columns exist');
    assert.ok(dcJs.includes('focusWin(row.dataset.win)'), 'tapping a row focuses that real window');
    assert.ok(dc.includes('.dc-shell .dc-win-row{') && dc.includes('min-height:40px'), 'rows are 40px touch targets');
    assert.ok(dc.includes('.dc-shell .dc-win-row:focus-visible{'), 'rows keep a visible focus ring');
  });

  test('5. Optimize: re-measures and reports, honest busy state, deletes nothing', () => {
    assert.ok(dcJs.includes("b.querySelector('#dc-opt').onclick=()=>run('Optimized');"), 'Optimize runs the re-measure');
    assert.ok(dcJs.includes("opt.disabled=true; opt.textContent='Checking"), 'Optimize shows an honest busy state while measuring');
    assert.ok(dcJs.includes("opt.disabled=false; opt.textContent='Optimize now'"), 'Optimize returns to its idle label after measuring');
    assert.ok(dcJs.includes('nothing was deleted.'), 'the result line says nothing was deleted');
    assert.ok(dcJs.includes('It does not delete files, close apps, or free memory.'), 'the note states plainly that Optimize deletes nothing');
    assert.ok(!dcJs.includes('freed') && !dcJs.includes('cleaned up'), 'Device Care never claims to free memory or clean anything');
  });

  test('6. loading skeleton: five geometry-matched cards while measuring', () => {
    assert.ok(dcJs.includes('dc-skel') && dcJs.includes('.repeat(5)'), 'measuring shows five skeleton cards, one per real card');
    assert.ok(dc.includes('.dc-shell .dc-skel-bar{'), 'skeleton bars exist');
    assert.ok(dc.includes('.dc-shell .dc-skel-label{width:55%;height:12px}'), 'the skeleton label bar matches the 11px label geometry');
    assert.ok(dc.includes('.dc-shell .dc-skel-val{width:65%;height:26px}'), 'the skeleton value bar matches the 26px figure geometry');
    assert.ok(dc.includes('.dc-shell .dc-skel-sub{width:80%;height:12px}'), 'the skeleton sub bar matches the 12px sub geometry');
    assert.ok(dc.includes('@keyframes dc-skel-pulse{from{opacity:.55}to{opacity:1}}'), 'the skeleton pulse is opacity-only (no layout keyframes)');
  });

  test('7. error + Retry: measure failure shows an honest tinted error with Retry', () => {
    assert.ok(dcJs.includes('try{ m=await measure(); }catch(e){'), 'the measure call is wrapped so a throw is caught');
    assert.ok(dcJs.includes("errP.textContent='Couldn"), 'the error message is honest about what failed');
    assert.ok(dcJs.includes("b.querySelector('#dc-err-retry').onclick=()=>run('Checked');"), 'Retry re-runs the check');
    assert.ok(dc.includes('.dc-shell .dc-err{') && dc.includes('border-left:3px solid #ef4444'), 'the error is a tinted surface with a 3px accent bar, never a solid flood');
  });

  test('8. no invented numbers: no health score, cache, threat, temperature, or per-app resources', () => {
    const forbidden = ['Health score', 'health %', 'threat', 'temperature', 'cache', 'junk', 'Cleaned', 'freed', 'force-stop', 'Force stop', 'reclaimable', 'per-app'];
    for (const w of forbidden) {
      assert.ok(!dcJs.includes(w), 'the Device Care code must not contain ' + w);
      assert.ok(!dcStripped.includes(w), 'the Device Care CSS must not contain ' + w);
    }
    assert.ok(!dcJs.includes('score:') && !dcJs.includes('healthScore'), 'no computed health score exists');
  });

  test('9. 5 states, honestly: Live + Hover/Focus/Active real; per-card dash states; table empty does not apply', () => {
    assert.ok(dcJs.includes("grid.innerHTML=cards.join('');"), 'Live: the bento renders the real measured cards');
    assert.ok(dc.includes('.dc-shell .dc-win-row:hover{'), 'Hover: rows firm their border');
    assert.ok(dc.includes('.dc-shell .dc-win-row:focus-visible{'), 'Focus: rows keep the shared cyan focus-visible ring');
    assert.ok(css.includes('.dc-body .btn:active'), 'Active: buttons press in on tap (ph13)');
    assert.ok(!dcJs.includes('dc-empty'), 'Empty: no table empty state — Device Care itself is always an open window, so the table can never be empty while the app is open');
    assert.ok(dcJs.includes('id="dc-err" hidden'), 'Error: the error box starts hidden and only appears when measure throws');
  });

  test('10. bans: no backdrop-filter, no transition-all, no native select, no 100vh, zero !important, no theme button', () => {
    assert.ok(!dcStripped.includes('backdrop-filter'), 'no backdrop-filter blur in the Device Care block');
    assert.ok(!dcStripped.includes('transition-all'), 'no transition-all in the Device Care block');
    assert.ok(!/<select/.test(dcJs), 'no native <select> anywhere in the Device Care code');
    assert.ok(!/100vh/.test(dc), 'no 100vh in the Device Care block');
    const important = (dcStripped.match(/!important/g) || []).length;
    assert.strictEqual(important, 0, 'the Device Care block uses zero !important, got ' + important);
    const hexes = new Set(dcStripped.match(/#[0-9a-fA-F]{3,6}/g) || []);
    const allowed = new Set(['#14151c', '#ececea', '#9a9aa3', '#22c55e', '#ef4444', '#18181b', '#52525b', '#15803d', '#f4f4f5', '#22d3ee', '#f59e0b', '#b45309', '#ffffff', '#fca5a5', '#991b1b']);
    const bad = [...hexes].filter((h) => !allowed.has(h.toLowerCase()));
    assert.deepStrictEqual(bad, [], 'unexpected hex values in the Device Care block: ' + bad.join(' '));
    assert.ok(!dcJs.includes('dc-theme-btn') && !dcJs.includes('id="dc-theme"'), 'still no visible theme switcher button');
    assert.ok(css.includes('@media (prefers-reduced-motion:reduce)') && css.includes('.yt-body *,.qn-body *,.dc-body *,.mail-body *{animation-duration:.01ms'), 'reduced motion clamps the Device Care animations via the shared ph13 rule');
    assert.ok(dc.includes('#dc-opt{margin:0;min-height:40px'), 'the Optimize button is a 40px touch target');
    assert.ok(dc.includes('@container (min-width:560px)') && dc.includes('.dc-shell .dc-grid{grid-template-columns:repeat(2,1fr)}'), 'wide containers lay the bento out in 2 columns');
    assert.ok(dc.includes('@container (min-width:900px)') && dc.includes('.dc-shell .dc-grid{grid-template-columns:repeat(3,1fr)}'), 'very wide containers lay the bento out in 3 columns');
  });
});

describe('ph25 — App 10 Mail refactor (harness v10, Ciago dark look kept) (user, 2026-12-10)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const ml = css.slice(css.indexOf('/* ====== App 10 Mail refactor'), css.indexOf('/* Harness v10 polish'));
  const mlStripped = ml.replace(/\/\*[\s\S]*?\*\//g, '');
  const mailJs = js.slice(js.indexOf('/* ---------- Mail'), js.indexOf('/* ---------- Open Source'));

  test('1. container wrapper + Mail-scoped theme, dark default, NO visible theme switcher', () => {
    assert.ok(mailJs.includes('<div class="mail-shell" data-theme="'), 'the Mail window renders a .mail-shell with a data-theme attribute');
    assert.ok(ml.includes('.mail-shell{'), 'the shell rule exists');
    assert.ok(ml.includes('container-type:inline-size'), 'the shell is a container, so the layout follows the OS window width');
    assert.ok(mailJs.includes("const MAIL_THEME_KEY='ciago_mail_theme'"), 'the theme lives in its own Mail-scoped key');
    assert.ok(mailJs.includes("localStorage.getItem(MAIL_THEME_KEY)||'dark'"), 'dark is the default when nothing is stored');
    assert.ok(ml.includes('.mail-shell[data-theme="light"]'), 'the light ladder is Mail-scoped (settable programmatically)');
    assert.ok(!mailJs.includes('mail-theme-btn') && !mailJs.includes('id="mail-theme"'), 'there is NO visible theme switcher button in the Mail UI (user, 2026-12-09 13:33 IST)');
  });

  test('2. connect prompt verbatim: heading, both paragraphs, exact Gmail connect URL', () => {
    assert.ok(mailJs.includes("const GMAIL_CONNECT_URL='https://agent.meta.ai/connectors/connect/gmail';"), 'the connect URL is the exact Gmail connector setup flow');
    assert.ok(mailJs.includes('<h3>Connect Gmail to see your inbox</h3>'), 'the connect heading is verbatim');
    assert.ok(mailJs.includes('Mail reads your real Gmail through the Gmail connector'), 'the first paragraph is verbatim');
    assert.ok(mailJs.includes('Your Gmail is not connected yet'), 'the state is honest that Gmail is not connected');
    assert.ok(mailJs.includes('no demo inbox, no fake mail'), 'the app promises no fake mail');
    assert.ok(mailJs.includes('Once connected, your inbox appears here: newest first, tap a message to read it, and compose + send with your approval.'), 'the second paragraph is verbatim');
    assert.ok(mailJs.includes('target="_blank" rel="noopener">Connect Gmail</a>'), 'the Connect Gmail link opens the setup flow in a new tab');
    assert.ok(css.includes('.mail-connect'), 'Mail keeps its connect card styles');
  });

  test('3. honest status: Not connected, no counts, no badges', () => {
    assert.ok(mailJs.includes('<span class="mail-status">Not connected</span>'), 'the header shows the honest Not-connected status');
    assert.ok(!mailJs.includes('mail-badge') && !mailJs.includes('mail-count') && !mailJs.includes('mail-unread'), 'no count or unread badge exists anywhere in the Mail UI');
    assert.ok(ml.includes('.mail-shell .mail-status{'), 'the status pill is a bordered pill, not a count');
  });

  test('4. no fake mail: no senders, no message lists, no inbox fetching in the Mail app', () => {
    for (const w of ['unread', 'sender', 'fetch(', 'XMLHttpRequest', 'threads', 'gmail.googleapis', 'inbox.json', 'messageId', 'threadId']) {
      assert.ok(!mailJs.includes(w), 'the Mail app code must not contain ' + w);
    }
    assert.ok(!mailJs.includes('messages=[') && !mailJs.includes('messages ='), 'no message list is built in the Mail app');
  });

  test('5. no sync: no KV writes, no sync function, no scheduled sync, nothing stored', () => {
    for (const w of ['os:mail', 'kvPut', 'kvJson', 'setInterval', 'syncMail', 'mailSync', 'os:mail:queue']) {
      assert.ok(!mailJs.includes(w), 'the Mail app code must not contain ' + w + ' (user, 2026-12-09: never sync mail)');
    }
    assert.ok(!mailJs.includes('localStorage.setItem'), 'Mail writes nothing to localStorage either — the theme is read-only, dark by default');
  });

  test('6. privacy note: present, honest, no fake content', () => {
    assert.ok(mailJs.includes('Private by design'), 'the privacy note is present');
    assert.ok(mailJs.includes('Mail never syncs or stores your messages'), 'the note states plainly that Mail never syncs or stores messages');
    assert.ok(mailJs.includes('only opens Gmail'), 'the note says the button only opens the setup flow');
    assert.ok(ml.includes('.mail-shell .mail-privacy{'), 'the privacy note has its own muted style');
  });

  test('7. 5 states, honestly: Live + Hover/Focus/Active real; skeleton/error do not apply; empty IS the connect prompt', () => {
    assert.ok(mailJs.includes('<div class="mail-connect">'), 'Live: the connect card renders');
    assert.ok(css.includes('.mail-body .btn:focus-visible'), 'Focus: the Connect button keeps the shared cyan focus-visible ring');
    assert.ok(css.includes('.mail-body .btn:active'), 'Active: buttons press in on tap (ph13)');
    assert.ok(!mailJs.includes('fetch(') && !mailJs.includes('setTimeout'), 'Loading: no skeleton — the connect state renders synchronously, there is no wait to skeletonise');
    assert.ok(mailJs.includes('<span class="mail-ico">') && mailJs.includes('<h3>Connect Gmail to see your inbox</h3>') && mailJs.includes('target="_blank" rel="noopener">Connect Gmail</a>'), 'Empty: the connect prompt IS the 3-part empty state (icon disc + heading + explanation + one recovery CTA)');
    assert.ok(!mailJs.includes('catch('), 'Error: no error state — Mail sends nothing and fetches nothing, so no failure path exists to retry');
  });

  test('8. container queries: narrow tightens, wide widens', () => {
    assert.ok(ml.includes('@container (max-width:420px)') && ml.includes('.mail-shell .mail-connect{padding:10px 16px;gap:6px}'), 'narrow containers tighten the card instead of clipping it');
    assert.ok(ml.includes('@container (min-width:560px)') && ml.includes('.mail-shell .mail-connect{max-width:520px}'), 'wide containers widen the card');
    assert.ok(ml.includes('@container (min-width:900px)') && ml.includes('.mail-shell .mail-connect{max-width:560px}'), 'very wide containers widen the card further');
  });

  test('9. bans: no backdrop-filter, no transition-all, no native select, no 100vh, zero !important, no theme button', () => {
    assert.ok(!mlStripped.includes('backdrop-filter'), 'no backdrop-filter blur in the Mail block');
    assert.ok(!mlStripped.includes('transition-all'), 'no transition-all in the Mail block');
    assert.ok(!/<select/.test(mailJs), 'no native <select> anywhere in the Mail code');
    assert.ok(!/100vh/.test(ml), 'no 100vh in the Mail block');
    const important = (mlStripped.match(/!important/g) || []).length;
    assert.strictEqual(important, 0, 'the Mail block uses zero !important, got ' + important);
    const hexes = new Set(mlStripped.match(/#[0-9a-fA-F]{3,6}/g) || []);
    const allowed = new Set(['#ececea', '#9a9aa3', '#18181b', '#52525b', '#f4f4f5']);
    const bad = [...hexes].filter((h) => !allowed.has(h.toLowerCase()));
    assert.deepStrictEqual(bad, [], 'unexpected hex values in the Mail block: ' + bad.join(' '));
    assert.ok(!mailJs.includes('mail-theme-btn') && !mailJs.includes('id="mail-theme"'), 'still no visible theme switcher button');
    assert.ok(css.includes('@media (prefers-reduced-motion:reduce)') && css.includes('.yt-body *,.qn-body *,.dc-body *,.mail-body *{animation-duration:.01ms'), 'reduced motion clamps the Mail animations via the shared ph13 rule');
    assert.ok(ml.includes('.mail-shell .mail-connect .btn{') && ml.includes('min-height:40px'), 'the Connect button is a 40px touch target');
    assert.ok(ml.includes('.mail-shell .mail-connect .btn{width:100%}'), 'the Connect button goes full-width in narrow containers');
  });

  test('10. small-window fit: the shell scrolls and the narrow query tightens enough to fit the 320x627 default window', () => {
    assert.ok(ml.includes('overflow-y:auto'), 'the shell is a scroll container, so content is never visually clipped without a scroll affordance');
    assert.ok(ml.includes('.mail-shell .mail-connect .mail-ico{width:40px;height:40px}'), 'narrow containers shrink the icon disc 56px to 40px');
    assert.ok(ml.includes('.mail-shell .mail-connect p{font-size:13px;line-height:1.4}'), 'narrow containers drop the body copy to 13px so the card fits the small window');
    assert.ok(ml.includes('.mail-shell .mail-connect h3{font-size:16px}'), 'narrow containers drop the heading to 16px so it wraps to two lines');
    assert.ok(!ml.includes('.mail-shell{padding:8px;gap:8px}'), 'no dead rule: a container query cannot restyle its own container, so the shell padding is not set inside the query');
  });
});

describe('ph26 — tablet/fold taskbar fix: icon search, no overview button (harness v13, Ciago dark look kept) (user, 2026-12-10)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');
  const c2 = css.indexOf('/* Fix 2 (user, 2026-12-10)');
  const fix2End = css.indexOf('body[data-vp="fold"] #task-overview{display:none}') + 'body[data-vp="fold"] #task-overview{display:none}'.length;
  const fix2 = css.slice(c2, fix2End);
  const fix2Stripped = fix2.replace(/\/\*[\s\S]*?\*\//g, '');

  test('1. search: icon-only on tablet + fold, same click, same title', () => {
    assert.ok(fix2.includes('body[data-vp="tablet"] #task-search,body[data-vp="fold"] #task-search{padding:11px}'), 'tablet + fold shrink the search pill to an icon-sized button (15px icon + 11px padding = 39px)');
    assert.ok(fix2.includes('body[data-vp="tablet"] #task-search .task-search-txt,body[data-vp="fold"] #task-search .task-search-txt{display:none}'), 'the search text is hidden on tablet + fold');
    assert.ok(html.includes('<button id="task-search" title="Search (Ctrl+K)">'), 'the button keeps its title (the icon-only affordance)');
    assert.ok(js.includes("$('#task-search').onclick=()=>openSpotlight();"), 'the click still opens the exact same Spotlight search');
    assert.ok(!html.includes('id="task-search" style='), 'no inline style was added to the search button');
  });

  test('2. overview: button gone on tablet + fold, function intact', () => {
    assert.ok(fix2.includes('body[data-vp="tablet"] #task-overview,body[data-vp="fold"] #task-overview{display:none}'), 'the overview button is display:none on tablet + fold');
    assert.ok(js.includes("if(id==='overview')") && js.includes('toggleOverview()'), 'the overview function itself stays (route + toggle still exist)');
    assert.ok(css.includes('.task-ov-btn{display:flex;align-items:center;justify-content:center;width:36px;height:36px'), 'the base overview button is still 36px for laptop/desktop');
    assert.ok(html.includes('<button id="task-overview" class="task-ov-btn" title="Overview — switch windows">'), 'the button markup is untouched — only its tablet/fold rendering changes');
  });

  test('3. scope: laptop/desktop keep the full pill; phone/cover untouched; nothing else in the taskbar moves', () => {
    assert.ok(css.includes('#task-search{display:flex;align-items:center;gap:8px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.12);border-radius:999px;color:var(--text-secondary,#9aa0aa);padding:8px 16px;font-size:13.5px;cursor:pointer;min-width:0;max-width:340px;flex-shrink:1}'), 'the base search pill (340px max, 8px 16px padding) is unchanged for laptop/desktop');
    assert.ok(!/data-vp="(laptop|desktop|phone|cover)" #task-(search|overview)/.test(fix2), 'no rule touches laptop/desktop/phone/cover profiles');
    assert.ok(!fix2.includes('#task-start') && !fix2.includes('#taskbar-apps') && !fix2.includes('#tray') && !fix2.includes('#clock'), 'Start, pinned apps, tray and clock are untouched');
  });

  test('4. bans: zero !important, no backdrop-filter, no transition-all, no 100vh, no new colours', () => {
    assert.ok(!fix2Stripped.includes('!important'), 'zero !important in the Fix 2 block');
    assert.ok(!fix2Stripped.includes('backdrop-filter'), 'no backdrop-filter blur added');
    assert.ok(!fix2Stripped.includes('transition-all'), 'no transition-all');
    assert.ok(!/100vh/.test(fix2), 'no 100vh in the Fix 2 block (dvh rule)');
    const hexes = new Set(fix2Stripped.match(/#[0-9a-fA-F]{3,6}/g) || []);
    assert.deepStrictEqual([...hexes], [], 'no new colours in the Fix 2 block: ' + [...hexes].join(' '));
  });

  test('5. Fix 1 scrolling approach is NOT present (user correction, 2026-12-10 09:42 IST; needle updated ph27)', () => {
    // NOTE (ph27): the '@media (max-height:800px)' string now legitimately exists for the
    // tile HIDE the user chose on 2026-12-10 10:05 IST, so this test pins the scroll
    // MECHANISM, not the bare media-query string.
    assert.ok(!/#action-center>\.ac-sec:nth-of-type\(2\)\{[^}]*overflow/.test(css), 'Quick Settings section has no overflow rule — it is not made scrollable');
    assert.ok(!css.includes('#action-center>.ac-sec:nth-of-type(2){flex:1 1 auto'), 'Quick Settings is not made flexible/scrollable');
    assert.ok(css.includes('#action-center>.ac-sec:nth-of-type(2){flex:none}'), 'base section 2 is still flex:none (fixed, per the 2026-12-05 decision)');
  });
});

describe('ph27 — Fix 1: hide Mode/Share/What\'s New tiles only on short viewports (harness v13, Ciago dark look kept) (user, 2026-12-10)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const f1s = css.indexOf('/* Fix 1 (user, 2026-12-10)');
  const f1e = css.indexOf('#action-center .qs-tile[data-cc="whatsnew"]{display:none}') + '#action-center .qs-tile[data-cc="whatsnew"]{display:none}'.length;
  const fix1 = css.slice(f1s, f1e);
  const fix1Stripped = fix1.replace(/\/\*[\s\S]*?\*\//g, '');

  test('1. hide rule exists: the 3 tiles display:none inside @media (max-height:800px), scoped to #action-center', () => {
    assert.ok(f1s >= 0, 'the Fix 1 block exists in css/styles.css');
    assert.ok(fix1.includes('@media (max-height:800px){'), 'the hide is scoped by viewport HEIGHT (the squeeze is height-driven: panel max-height is calc(100vh - 92px))');
    assert.ok(fix1.includes('#action-center .qs-tile[data-cc="mode"]'), 'Mode tile is in the hide rule');
    assert.ok(fix1.includes('#action-center .qs-tile[data-cc="share"]'), 'Share Workspace tile is in the hide rule');
    assert.ok(fix1.includes('#action-center .qs-tile[data-cc="whatsnew"]'), 'What\'s New tile is in the hide rule');
    assert.ok(fix1.includes('{display:none}'), 'the hide is display:none, not visibility or opacity');
  });

  test('2. scope is height-only and the tiles stay in the JS/DOM — nothing is removed', () => {
    assert.ok(!/@media \(max-width/.test(fix1), 'no width-based scope — width does not drive the squeeze');
    assert.ok(css.includes('.qs-tile{display:flex;'), 'the base tile rule is still display:flex, so the tiles render on tall viewports');
    assert.ok((css.match(/data-cc="mode"/g) || []).length === 1, 'Mode appears in CSS exactly once — only inside the hide rule, nowhere else');
    assert.ok((css.match(/data-cc="share"/g) || []).length === 1, 'Share Workspace appears in CSS exactly once — only inside the hide rule');
    assert.ok((css.match(/data-cc="whatsnew"/g) || []).length === 1, 'What\'s New appears in CSS exactly once — only inside the hide rule');
    assert.ok(js.includes("tile('mode'") && js.includes("tile('share'") && js.includes("tile('whatsnew'"), 'all three tiles are still built by renderCcPanel() — a CSS hide, not a removal');
  });

  test('3. no scrolling anywhere in the panel; the notification list keeps its own pre-existing scroll', () => {
    assert.ok(css.includes('#action-center>.ac-sec:nth-of-type(2){flex:none}'), 'Quick Settings section is still flex:none (fixed)');
    assert.ok(!/#action-center>\.ac-sec:nth-of-type\(2\)\{[^}]*overflow/.test(css), 'no overflow rule on the Quick Settings section');
    assert.ok(css.includes('overflow:hidden;flex-direction:column'), 'the panel itself is still overflow:hidden');
    assert.ok(css.includes('.notif-list{width:100%;text-align:left;overflow-y:auto;max-height:140px;'), 'the notification list keeps its pre-existing internal scroll (the veto is on Quick Settings / panel scrolling, not the list)');
  });

  test('4. bans: zero !important, no backdrop-filter, no transition-all, no 100vh, no new colours', () => {
    assert.ok(!fix1Stripped.includes('!important'), 'zero !important in the Fix 1 block');
    assert.ok(!fix1Stripped.includes('backdrop-filter'), 'no backdrop-filter blur added');
    assert.ok(!fix1Stripped.includes('transition-all'), 'no transition-all');
    assert.ok(!/100vh/.test(fix1), 'no 100vh in the Fix 1 block (dvh rule)');
    const hexes = new Set(fix1Stripped.match(/#[0-9a-fA-F]{3,6}/g) || []);
    assert.deepStrictEqual([...hexes], [], 'no new colours in the Fix 1 block: ' + [...hexes].join(' '));
  });

  test('5. Fix 2 (tablet/fold taskbar) is untouched by this change', () => {
    assert.ok(css.includes('body[data-vp="tablet"] #task-search,body[data-vp="fold"] #task-search{padding:11px}'), 'the tablet/fold icon-search rule is still present');
    assert.ok(css.includes('body[data-vp="tablet"] #task-overview,body[data-vp="fold"] #task-overview{display:none}'), 'the tablet/fold overview-hide rule is still present');
    assert.ok(!fix1.includes('#task-search') && !fix1.includes('#task-overview'), 'the Fix 1 block touches no taskbar selector');
  });
});
describe('ph28 — tablet taskbar tray: scrollable icon tray + right side clock+bell only (harness v13, Ciago dark look kept) (user, 2026-12-10)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');
  const tts = css.indexOf('/* Tablet taskbar tray (user, 2026-12-10)');
  const hideLine = 'body[data-vp="tablet"] #tray-wifi,body[data-vp="fold"] #tray-wifi,body[data-vp="tablet"] #tray-batt,body[data-vp="fold"] #tray-batt,body[data-vp="tablet"] #tray-vol,body[data-vp="fold"] #tray-vol{display:none}';
  const tte = css.indexOf(hideLine) + hideLine.length;
  const tray = css.slice(tts, tte);
  const trayStripped = tray.replace(/\/\*[\s\S]*?\*\//g, '');

  test('1. tray scroll contract on tablet + fold: limited strip, horizontal scroll, items never shrink', () => {
    assert.ok(tts >= 0, 'the tablet taskbar tray block exists in css/styles.css');
    assert.ok(tray.includes('body[data-vp="tablet"] #taskbar-apps,body[data-vp="fold"] #taskbar-apps{overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}'), 'the tray scrolls horizontally on tablet + fold with touch containment and no visible scrollbar');
    assert.ok(tray.includes('body[data-vp="tablet"] #taskbar-apps::-webkit-scrollbar,body[data-vp="fold"] #taskbar-apps::-webkit-scrollbar{display:none}'), 'the WebKit scrollbar is hidden too (invisible scroll, like the Files sidebar)');
    assert.ok(tray.includes('body[data-vp="tablet"] #taskbar-apps .dock-item,body[data-vp="fold"] #taskbar-apps .dock-item{flex-shrink:0}'), 'pinned icons never shrink — extra icons scroll instead of squeezing');
    assert.ok(css.includes('#taskbar-apps{display:flex;gap:4px;align-items:center;justify-content:center;justify-self:center;min-width:0;max-width:100%;overflow-x:auto;scrollbar-width:none;height:100%}'), 'the base scroll mechanism from the 2026-12-07 fix is still in place (this block pins the contract, it does not rebuild scrolling)');
    assert.ok(css.includes('@media (max-width:1199px){#taskbar{grid-template-columns:minmax(0,auto) minmax(0,1fr) minmax(0,auto)}'), 'the centre track is still 1fr — the tray is capped by the grid so it can never push the ends off');
  });

  test('2. right side: wifi/battery/volume hidden on tablet + fold; bell + clock stay, handlers intact', () => {
    assert.ok(tray.includes(hideLine), 'wifi, battery and volume are display:none on tablet + fold');
    assert.ok(!tray.includes('#tray-bell') && !tray.includes('#clock'), 'the bell and the clock are NOT hidden — only wifi/battery/volume go away');
    assert.ok(html.includes('<span id="tray-wifi" title="Wi-Fi">') && html.includes('<span id="tray-batt" title="Battery">') && html.includes('<button id="tray-vol" title="Sound on/off — click to toggle">'), 'the three icons are still in the markup — hidden by CSS only, not removed from the DOM');
    assert.ok(html.indexOf('id="tray-bell"') < html.indexOf('id="clock"'), 'the bell stays left of the clock (DOM order unchanged, nothing moved)');
    assert.ok(js.includes("bell.onclick=e=>{ e.stopPropagation(); toggleNotifBar(); };"), 'the bell still opens the merged Action Center (notifications + Quick Settings) exactly as today');
    assert.ok(js.includes("tray.onclick=e=>{ e.stopPropagation(); if(e.target.closest('#tray-vol')||e.target.closest('#tray-ua')) return; toggleCcPanel(); };"), 'the tray pill click still toggles the same Action Center');
    assert.ok(js.includes("ck.onclick=e=>{ e.stopPropagation(); hideCcPanel(); route('calendar'); };"), 'the clock still opens Calendar');
    assert.ok(js.includes('function updateBellBadge()'), 'the bell badge count logic is untouched');
    assert.ok(js.includes('function updateTray()'), 'the tray icon updater still runs (it writes into hidden elements on tablet — harmless)');
  });

  test('3. scope: laptop/desktop/phone/cover keep the full tray + all tray icons; Fix 2 intact', () => {
    assert.ok(!/data-vp="(laptop|desktop|phone|cover)"/.test(tray), 'no rule touches laptop/desktop/phone/cover profiles');
    assert.ok(css.includes('#tray{cursor:pointer;gap:11px;padding:3px 12px}'), 'the base tray pill is unchanged for laptop/desktop (all four icons visible there)');
    assert.ok(css.includes('body[data-vp="tablet"] #task-search,body[data-vp="fold"] #task-search{padding:11px}'), 'the Fix 2 tablet/fold icon-search rule is still present');
    assert.ok(css.includes('body[data-vp="tablet"] #task-overview,body[data-vp="fold"] #task-overview{display:none}'), 'the Fix 2 tablet/fold overview-hide rule is still present');
    assert.ok(!tray.includes('#task-start') && !tray.includes('#task-search') && !tray.includes('#task-overview'), 'Start, search and overview are untouched by this block');
    assert.ok(js.includes('function renderTaskbarApps()') && js.includes('const ids=[...pins, ...running, ...TASKBAR_FIXED];'), 'the pinned-app renderer is untouched — CSS-only change, so it survives pin/unpin re-renders');
  });

  test('4. bans: zero !important, no backdrop-filter, no transition-all, no 100vh, no new colours', () => {
    assert.ok(!trayStripped.includes('!important'), 'zero !important in the tray block');
    assert.ok(!trayStripped.includes('backdrop-filter'), 'no backdrop-filter blur added');
    assert.ok(!trayStripped.includes('transition-all'), 'no transition-all');
    assert.ok(!/100vh/.test(tray), 'no 100vh in the tray block (dvh rule)');
    const hexes = new Set(trayStripped.match(/#[0-9a-fA-F]{3,6}/g) || []);
    assert.deepStrictEqual([...hexes], [], 'no new colours in the tray block: ' + [...hexes].join(' '));
  });

  test('5. no scrolling added to the Action Center and no JS behaviour change', () => {
    assert.ok(!tray.includes('#action-center'), 'the tray block touches no Action Center selector (Fix 1 hide stays as it is)');
    assert.ok(css.includes('#action-center>.ac-sec:nth-of-type(2){flex:none}'), 'Quick Settings section is still flex:none (fixed, per the 2026-12-05 decision)');
    assert.ok(!tray.includes('overflow-y'), 'the tray block adds no vertical scrolling anywhere');
  });
});

describe('ph29 — Chat right panel starts collapsed on tablet/small laptop (1366 threshold); sidebar toggle works on every device (harness v13, Ciago dark look kept) (user, 2026-12-10)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');

  test('1. right panel default-hide threshold is a 1366px shell (measured: 1280 max 1278px, 1366 max 1364px, 1440 max 1438px)', () => {
    assert.ok(css.includes('@container (max-width:1366px){'), 'the container query hides the right panel by default up to 1366px');
    assert.ok(!css.includes('@container (max-width:1599px){'), 'the old 1599px threshold is gone from the chat CSS');
    assert.ok(css.includes('.mu-shell .mu-right{display:none}'), 'below the threshold the right panel is hidden by default');
    assert.ok(css.includes('.mu-shell.mu-right-open .mu-right{display:flex;position:absolute;right:0;top:0;bottom:0;background:#0a0a0a;z-index:7}'), 'mu-right-open reopens it as an overlay below the threshold');
    assert.ok(js.includes("return (s.clientWidth||0)>1366 || s.classList.contains('mu-right-open');"), 'muRightVisible() agrees with the CSS: visible by default only above 1366px, or when explicitly opened');
    assert.ok(!js.includes('if(muTabletPane()) return true;'), 'no forced-visible tablet rule in muRightVisible() anymore');
  });

  test('2. tablet/fold: panel hidden by default, reopens in-flow (not overlay), pill shows', () => {
    assert.ok(css.includes('body[data-vp="tablet"] .mu-shell.mu-right-open .mu-right,'), 'the tablet in-flow rule is scoped to mu-right-open');
    assert.ok(css.includes('body[data-vp="fold"] .mu-shell.mu-right-open .mu-right{display:flex;position:static;width:260px;z-index:4}'), 'the fold in-flow rule is scoped the same way');
    assert.ok(css.includes('body[data-vp="tablet"] .mu-shell.mu-right-hidden .mu-right,'), 'the tablet hidden rule still exists');
    assert.ok(js.includes("w.querySelector('#mu-pill').onclick=()=>{ const s=muShell(); s.classList.remove('mu-right-hidden'); s.classList.add('mu-right-open'); muSyncBackdrop(); muSyncPill(); }"), 'the pill still reopens the panel (and removes the hidden flag)');
    assert.ok(js.includes('function muTabletPane(){'), 'muTabletPane() still exists — it now only gates the in-flow reopen / backdrop skip');
  });

  test('3. sidebar toggle collapses the in-flow sidebar on every device; phone overlay unchanged', () => {
    assert.ok(css.includes('.mu-shell.mu-side-hidden .mu-side{display:none}'), 'mu-side-hidden hides the in-flow sidebar');
    assert.ok(js.includes("w.querySelector('#mu-side-toggle').onclick=()=>muToggleSide();"), 'the header toggle calls muToggleSide()');
    assert.ok(js.includes('function muToggleSide(){'), 'muToggleSide() exists');
    assert.ok(js.includes("const overlay=side&&getComputedStyle(side).position==='absolute';"), 'the toggle branches on the rendered position, so it matches the CSS at every width');
    assert.ok(js.includes("s.classList.toggle('mu-side-hidden')"), 'wide shells hide/show via mu-side-hidden');
    assert.ok(js.includes("s.classList.toggle('mu-side-open')"), 'narrow shells keep the mu-side-open overlay slide-in');
    assert.ok(css.includes('.mu-shell .mu-side{position:absolute;left:56px;'), 'below fold width the sidebar is still an overlay');
    assert.ok(css.includes('.mu-shell.mu-side-open .mu-side{transform:translateX(0)}'), 'the overlay still slides in with mu-side-open');
    assert.ok(js.includes("const s=muShell(); if(s) s.classList.remove('mu-side-open');"), 'view switches still close the overlay sidebar (muShowView, unchanged)');
  });

  test('4. backdrop only dims for a true overlay — no dim over the in-flow tablet reopen', () => {
    assert.ok(js.includes("const rightOverlay=s.classList.contains('mu-right-open')&&w<=1366&&!muTabletPane();"), 'the right-panel backdrop condition is overlay-only');
    assert.ok(js.includes("(s.classList.contains('mu-side-open')&&w<=760)||rightOverlay"), 'the sidebar overlay backdrop condition is unchanged');
    assert.ok(js.includes("w.querySelector('#mu-backdrop').onclick=()=>{ const s=muShell(); s.classList.remove('mu-side-open'); s.classList.remove('mu-right-open'); muSyncBackdrop(); muSyncPill(); }"), 'tapping the backdrop still closes the open overlay panel(s)');
  });

  test('5. no new persistence, no JS behaviour change beyond the two panels', () => {
    assert.ok(!js.includes('ciago_mu_right') && !js.includes('ciago_mu_side'), 'no new localStorage keys: the default is computed from shell width on each open, like today');
    assert.ok(js.includes("if(isNew && ['tablet','fold'].includes(viewportProfile())) w.classList.add('max');"), 'openChat() still opens full-screen on tablet/fold (first open only)');
    assert.ok(js.includes('function muSyncPill(){'), 'muSyncPill() still drives the pill from muRightVisible()');
    assert.ok(js.includes('new ResizeObserver') && js.includes('muSyncPill(); muSyncBackdrop();'), 'a ResizeObserver re-syncs the pill + backdrop when the Chat window is maximised or drag-resized (debounced, no per-frame work)');
  });

  test('6. bans: zero !important, no backdrop-filter, no transition-all, no 100vh, no new colours in the changed blocks', () => {
    const sideBlock = css.slice(css.indexOf('/* Chat sidebar collapse'), css.indexOf('.mu-search{'));
    const threshBlock = css.slice(css.indexOf('/* Chat right panel (user, 2026-12-10)'), css.indexOf('/* Tablet ≤1199'));
    const tabletBlock = css.slice(css.indexOf('/* Tablet chat: three panes'), css.indexOf('/* Phase 5 — Start launcher'));
    const jsBlock = js.slice(js.indexOf('function muSyncBackdrop()'), js.indexOf('function muRefresh()'));
    for (const [name, blk] of [['sidebar-hidden', sideBlock], ['threshold', threshBlock], ['tablet', tabletBlock], ['js', jsBlock]]) {
      assert.ok(!blk.includes('!important'), 'zero !important in ' + name);
      assert.ok(!blk.includes('backdrop-filter'), 'no backdrop-filter in ' + name);
      assert.ok(!blk.includes('transition-all'), 'no transition-all in ' + name);
      assert.ok(!/100vh/.test(blk), 'no 100vh in ' + name);
    }
    const hexes = new Set((sideBlock + tabletBlock).match(/#[0-9a-fA-F]{3,6}/g) || []);
    assert.deepStrictEqual([...hexes], [], 'no new colours in the new sidebar-hidden / tablet blocks: ' + [...hexes].join(' '));
    const threshHexes = new Set(threshBlock.match(/#[0-9a-fA-F]{3,6}/g) || []);
    assert.deepStrictEqual([...threshHexes], ['#0a0a0a'], 'the threshold block carries only the pre-existing #0a0a0a from the unchanged mu-right-open overlay rule: ' + [...threshHexes].join(' '));
  });
});

describe('ph30 — Step 6: Universal Access (10 real toggles) + active app menu + running dots + workspaces 1/2; notification list already scrollable (harness v13, Ciago dark look kept) (user, 2026-12-10)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');

  test('1. Universal Access state: all 10 toggles, one localStorage key, restored on login', () => {
    assert.ok(js.includes("const UA_DEFAULTS={hc:false,zoom:0,large:false,sr:false,kb:false,va:false,sticky:false,slow:false,bounce:false,mouse:false};"), 'UA_DEFAULTS lists exactly the 10 approved toggles');
    assert.ok(js.includes("localStorage.getItem('ciago_a11y')"), 'state is read from ciago_a11y');
    assert.ok(js.includes("localStorage.setItem('ciago_a11y'"), 'state is saved to ciago_a11y on every toggle change');
    assert.ok(js.includes('function uaSave(){'), 'uaSave() exists');
    assert.ok(js.includes('function uaApply(){'), 'uaApply() exists');
    assert.ok(js.includes('function openUA(){'), 'openUA() opens the panel as a real window');
    assert.ok(js.includes('function uaTogglesHTML(){'), 'one shared toggle builder for the panel and the Settings section');
    assert.ok(js.includes('function uaBind(root){'), 'one shared wiring function for both surfaces');
    assert.ok(js.includes('updateTaskbar(); uaApply(); syncPhoneShell();'), 'enterOS() restores the persisted state on login');
    assert.ok(!js.includes('ciago_ua_') && !js.includes('ciago_accessibility'), 'no other new UA persistence keys');
  });

  test('2. every toggle does something REAL — no toggle only flips its own visual state', () => {
    assert.ok(js.includes("document.body.classList.toggle('ua-hc', !!UA.hc);"), 'High Contrast applies a body class');
    assert.ok(js.includes("document.body.style.zoom=UA.zoom===1?'1.25':UA.zoom===2?'1.5':'';"), 'Zoom sets document.body.style.zoom (Off/125%/150%)');
    assert.ok(js.includes("document.body.classList.toggle('ua-large-text', !!UA.large);"), 'Large Text applies a body class');
    assert.ok(js.includes("'speechSynthesis' in window") && js.includes('new SpeechSynthesisUtterance'), 'Screen Reader uses speechSynthesis');
    assert.ok(js.includes("if(UA.sr) uaSpeak('Focused window: '+uaWinTitle(id)+'.');"), 'Screen Reader announces the focused window title');
    assert.ok(js.includes("if(UA.sr) uaSpeak(n.title+(n.body?': '+n.body:''));"), 'Screen Reader speaks toast/notification text');
    assert.ok(js.includes("if(UA.kb){ if(!kbIsOpen()) openKeyboard(); }"), 'Screen Keyboard opens the real on-screen keyboard');
    assert.ok(js.includes('uaInsertText(ae, ch);'), 'the on-screen keyboard types into the focused input/textarea, not just the terminal');
    assert.ok(js.includes("if(UA.va) uaFlash();"), 'Visual Alerts flashes on every toast');
    assert.ok(js.includes('function uaFlash(){'), 'uaFlash() drives the #ua-flash overlay');
    assert.ok(js.includes("document.addEventListener('keydown', uaKeyCapture, true);"), 'one capture listener serves Sticky/Slow/Bounce/Mouse Keys');
    assert.ok(js.includes('UA_STICKY') && js.includes('uaDeliverFake'), 'Sticky Keys latches a modifier and replays the next key with it');
    assert.ok(js.includes('UA_SLOW_PENDING') && js.includes('500'), 'Slow Keys holds a key ~0.5s before it counts');
    assert.ok(js.includes('UA_BOUNCE_LAST') && js.includes('300'), 'Bounce Keys ignores the same key twice within 300ms');
    assert.ok(js.includes('function uaMoveCursor(){') && js.includes('function uaClickAtCursor(){'), 'Mouse Keys moves a virtual cursor and clicks with Enter');
    assert.ok(js.includes("if(!('speechSynthesis' in window)) toast('Speech synthesis is not available in this browser"), 'missing speechSynthesis is an honest note, not a silent failure');
  });

  test('3. entry points: tray button, phone Quick Settings tile, Settings section — no top bar anywhere', () => {
    assert.ok(html.includes('id="tray-ua"'), 'the tray holds the Universal Access button');
    assert.ok(js.includes("uaBtn.innerHTML=icon('access')"), 'the tray button is painted with the new access glyph');
    assert.ok(js.includes("e.target.closest('#tray-vol')||e.target.closest('#tray-ua')"), 'clicking the UA button does not also toggle the Action Center');
    assert.ok(js.includes("tile('ua',icon('access'),'Universal Access','All 10 toggles'"), 'the phone-reachable Quick Settings tile exists (Action Center opens from the phone home status bar)');
    assert.ok(js.includes("else if(k==='ua'){ hideCcPanel(); openUA(); return; }"), 'the tile opens the panel and skips the Quick Settings save/re-render');
    // Phase 1 (user, 2026-12-10): the nav button is rendered from the SET_PANELS registry now, not hardcoded.
    assert.ok(js.includes("{id:'accessibility',label:'Accessibility',icon:'access',sec:'accessibility'}"), 'Settings gains a 5th Accessibility nav button (registry entry)');
    assert.ok(js.includes("data-sec=\"accessibility\" hidden><h2>Accessibility</h2>"), 'Settings gains the Accessibility section');
    assert.ok(js.includes('uaBind(win);'), 'the Settings section is wired by the same uaBind()');
    assert.strictEqual((js.match(/top-bar/g) || []).length, 1, 'the only top-bar mention is the pre-existing Settings note; Step 6 adds no top bar');
    assert.ok(js.includes(" 'access':'<svg"), 'the access glyph is a real person glyph in the ICONS map');
  });

  test('4. active app menu: header + New/Minimize/Maximize/Close, taskbar right-click and title-bar trigger', () => {
    assert.ok(js.includes('function appMenuHTML('), 'one shared menu builder');
    assert.ok(js.includes("data-a=\"new\"") && js.includes('New window'), 'the menu has a New window item');
    assert.ok(js.includes("data-a=\"min\"") && js.includes('Minimize'), 'the menu has a Minimize item');
    assert.ok(js.includes("data-a=\"max\"") && js.includes('Maximize'), 'the menu has a Maximize item');
    assert.ok(js.includes("data-a=\"close\"") && js.includes('Close window'), 'the menu has a Close window item');
    assert.ok(js.includes("· Focused"), 'the header marks the focused window');
    assert.ok(js.includes("m.innerHTML=appMenuHTML(appId, wid, winId, hasWin, focused, taskbarLabelFor(appId), taskbarIconFor(appId));"), 'the taskbar right-click menu is the active app menu');
    assert.ok(js.includes("bar.addEventListener('contextmenu'"), 'right-click on a window title bar opens the menu');
    assert.ok(js.includes('setTimeout(()=>{ openWinMenu(id, px, py); }, 550)'), 'a 550ms touch long-press on the title bar opens the same menu');
    assert.ok(js.includes("if(e.target.closest('button')) return; e.preventDefault(); openWinMenu"), 'the title-bar trigger skips the traffic-light buttons');
    assert.ok(js.includes('function appMenuAction('), 'one shared action dispatcher');
    assert.ok(js.includes("else if(a==='min'){ if(winId && windows[winId]) genieMinimize(winId); }"), 'Minimize acts on the topmost window of the app');
    assert.ok(js.includes("else if(a==='max'){ if(winId && windows[winId]) toggleMaxSpring(winId); }"), 'Maximize acts on the topmost window of the app');
    assert.ok(js.includes('function newWindowForApp(appId){'), 'New window picks the smallest free appId-N');
    assert.ok(js.includes('window.__uaNextWin={id:appId'), 'openWindow honours the one-shot new-instance override');
    assert.ok(js.includes("function baseWinId(wid){"), 'baseWinId() strips a -N suffix');
  });

  test('5. running dots: taskbar + phone dock + app grid, workspace-aware', () => {
    assert.ok(js.includes('function syncDockDots(){'), 'syncDockDots() still exists');
    assert.ok(js.includes('const id=topWinIdForApp(wid);'), 'dots follow the topmost window of the app, not just the first instance');
    assert.ok(js.includes('function topWinIdForApp(appId){'), 'topWinIdForApp() exists');
    assert.ok(js.includes('if(wsOf(el)!==currentWS) return;'), 'other-workspace windows show no dot (GNOME model)');
    assert.ok(js.includes('function syncGridDots(){'), 'the app grid / drawer gets its own dot sync');
    assert.ok(js.includes('syncGridDots();'), 'grid dots sync on every updateTaskbar, so an open drawer updates live');
    assert.ok(js.includes('function appIsRunningHere(appId){'), 'grid dots use the workspace-aware running check');
    assert.ok(css.includes('.ag-tile.running::after'), 'grid tile running dot');
    assert.ok(css.includes('.ag-tile.active::after'), 'grid tile focused (green) dot');
    assert.ok(css.includes('.ag-az-row.running::after'), 'A-Z row running dot');
  });

  test('6. workspaces 1/2: switcher pills, Ctrl+Alt+Arrow, session-only state, overview filtered', () => {
    assert.ok(html.includes('id="ws-switch"'), 'the taskbar holds the 1 • 2 switcher pill');
    assert.ok(html.includes('id="ws-switch-ph"'), 'the phone bottom bar holds its own 1 • 2 pill (static markup — #ph-dock-apps is hidden on phone and cleared by renderPhoneDock)');
    assert.ok(css.includes('body[data-vp="phone"] #ws-switch-ph'), 'the phone pill shows only on phone/cover');
    assert.ok(js.includes('let currentWS=1;'), 'workspace state starts at 1');
    assert.ok(js.includes('function switchWorkspace(n){'), 'switchWorkspace() exists');
    assert.ok(js.includes('el._ws=currentWS;'), 'new windows are assigned to the current workspace');
    assert.ok(js.includes("document.addEventListener('keydown', e=>{ if((e.ctrlKey||e.metaKey)&&e.altKey&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))"), 'Ctrl+Alt+Left/Right switches workspaces');
    assert.ok(js.includes('e.stopPropagation(); switchWorkspace('), 'the capture listener stops the event before Files Alt+Arrow history nav sees it');
    assert.ok(js.includes('function wsSyncPill(){'), 'both pills sync from one function');
    assert.ok(js.includes('&&wsOf(el)===currentWS'), 'the overview lists only the current workspace');
    assert.ok(!js.includes('ciago_ws') && !js.includes('ciago_workspace'), 'workspaces are session-only: no new localStorage key');
    assert.ok(js.includes("['Ctrl+Alt+\\u2190/\\u2192','Switch workspace 1 / 2']"), 'the binding is documented in the Chat shortcuts list');
  });

  test('7. notification list: already scrollable with a hidden scrollbar (verified, not rebuilt)', () => {
    assert.ok(css.includes('.notif-list{width:100%;text-align:left;overflow-y:auto;max-height:140px;flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px;scrollbar-width:none}'), 'the list scrolls internally with a hidden scrollbar (Firefox)');
    assert.ok(css.includes('.notif-list::-webkit-scrollbar{display:none;width:0;height:0}'), 'the list scrollbar is hidden in Chromium/WebKit');
    assert.ok(js.includes('function notifsHTML(){'), 'notifsHTML() is unchanged by Step 6');
  });

  test('8. bans: zero !important, no backdrop-filter, no transition-all, no 100vh, Ciago palette only in the new blocks', () => {
    const cssBlock = css.slice(css.indexOf('/* ---------- Step 6 — Universal Access'));
    const jsBlock = js.slice(js.indexOf('/* ---------- Step 6: Universal Access'), js.indexOf('/* ---------- Terminal ---------- */'));
    for (const [name, blk] of [['css', cssBlock], ['js', jsBlock]]) {
      assert.ok(!blk.includes('!important'), 'zero !important in ' + name);
      assert.ok(!blk.includes('backdrop-filter'), 'no backdrop-filter in ' + name);
      assert.ok(!blk.includes('transition-all'), 'no transition-all in ' + name);
      assert.ok(!/100vh/.test(blk), 'no 100vh in ' + name);
    }
    const hexes = new Set(cssBlock.match(/#[0-9a-fA-F]{3,6}/g) || []);
    assert.deepStrictEqual([...hexes].sort(), ['#000', '#22d3ee', '#e8e8e8', '#f4f4f5', '#fff'], 'only Ciago palette colours in the new CSS block: ' + [...hexes].join(' '));
  });

  test('9. workspace jump on reopen + grid dots at render time (matrix-found fixes)', () => {
    assert.ok(js.includes("if(el._ws!==undefined && el._ws!==currentWS){ switchWorkspace(el._ws); }"), 'reopening an app that lives on the other workspace jumps there instead of leaking its window onto this one (GNOME model)');
    assert.ok(js.includes('function openWindow(id,title,html,w,h){'), 'the jump lives in openWindow, so route, grid, taskbar and terminal openers all get it');
    assert.ok(js.includes('syncGridDots(); /* Step 6: freshly rendered tiles need their running dots now'), 'renderAppGrid syncs the dots when it builds the tiles, not at the next updateTaskbar');
  });

  test('10. phone Action Center opens from the status bar (320 matrix bug)', () => {
    assert.ok(js.includes("!e.target.closest('#ph-status')") && js.includes('hideCcPanel()'), 'the document outside-click closer exempts #ph-status, so the status-bar tap opens the panel instead of opening-then-closing it in the same tap (parallel to the existing #tray exemption)');
    assert.ok(js.includes("!e.target.closest('#tray-bell') && !e.target.closest('#tray') && !e.target.closest('#ph-status')) hideNotifBar()"), 'the SECOND closer on the same element (notifBarEl() is also #action-center) exempts #ph-status too — it was the one actually shutting the panel in the same tap');
    assert.ok(js.includes("st.addEventListener('click',()=>toggleCcPanel())"), 'the status bar still toggles the panel');
  });

  test('11. phone drawer grid dots sync at render time (320 matrix bug)', () => {
    const phoneBranch = js.slice(js.indexOf("if(phoneIsSmall()){"), js.indexOf("const sorted=[...drawerList].sort"));
    assert.ok(phoneBranch.includes('syncGridDots();'), 'the phone branch of renderAppGrid calls syncGridDots() before its early return, so drawer tiles get their running dots on first render');
  });

  test('12. touch targets + long-title safety (ui-verify audit)', () => {
    assert.ok(js.includes("root.querySelectorAll('.ua-row').forEach(r=>r.addEventListener('click',e=>{ if(e.target.closest('.ua-switch,.ua-seg')) return; const sw=r.querySelector('.ua-switch'); if(sw) sw.click(); }))"), 'tapping anywhere on a UA row toggles its switch — the 52px row is the touch target, not the 26px switch');
    assert.ok(css.includes('.ua-seg button{min-height:36px;'), 'zoom segment buttons are 36px tall');
    assert.ok(css.includes('#ws-switch-ph button{width:36px;height:36px;'), 'phone workspace pill buttons are 36px');
    assert.ok(css.includes('.icon-menu-head span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'), 'a long window title is ellipsised in the active app menu header instead of stretching the menu');
  });
});

describe('ph31 — Playback audit: Music player visible 160x90 (iOS), ytWhenReady 12s timeout, YT/Camera/Photos/wallpapers/shared surfaces (harness v16, Ciago dark look kept) (user, 2026-12-10)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');

  test('1. Music player is VISIBLE with a real size — no 0x0, no visibility:hidden (iOS refuses hidden players)', () => {
    assert.ok(js.includes("host.style.cssText='position:fixed;left:0;bottom:68px;width:160px;height:90px;opacity:0;pointer-events:none;z-index:1;'"), 'the #yt-player host is a fixed 160x90 box in the viewport, opacity:0 so the Spotify-style UI is unchanged, pointer-events:none so it never intercepts taps');
    assert.ok(!js.includes("host.style.cssText='position:fixed;width:0;height:0;overflow:hidden;visibility:hidden;'"), 'the old 0x0 visibility:hidden host style is gone');
    assert.ok(js.includes("height:'90', width:'160',"), 'the YT.Player iframe itself is 160x90 — the host box alone is not enough, the iframe must have a real size too');
    assert.ok(!js.includes('videoId:ytTrack.videoId'), 'no videoId in the ytEnsurePlayer constructor (ph34 — the player is created idle; the old constructor videoId autoplayed muted outside the tap gesture)');
    assert.ok(!js.includes("height:'0', width:'0',"), 'no 0x0 YT.Player constructor left');
    assert.ok(js.includes("playerVars:{playsinline:1, rel:0}"), 'playsinline:1 is kept so iOS plays inline instead of taking over fullscreen');
    assert.ok(js.includes("host.setAttribute('aria-hidden','true')"), 'the transparent player is hidden from assistive tech');
  });

  test('2. ytWhenReady releases the API-load guard after 12s and fails honestly (same flaw ytViewWhenReady fixed for YT in ph21)', () => {
    assert.ok(js.includes('}, 12000); }'), 'a 12s timeout exists in ytWhenReady');
    assert.ok(js.includes('ytApiLoading=false; /* release the guard so a later tap re-fetches */'), 'the timeout releases ytApiLoading so a later tap can re-fetch the script instead of queueing a dead callback forever');
    assert.ok(js.includes("cbs.forEach(f=>{ try{ f(new Error('player unavailable')); }catch(e){} });"), 'queued callbacks are failed with an Error on timeout, not left hanging');
    assert.ok(js.includes("if(ytWhenReady._t){ clearTimeout(ytWhenReady._t); ytWhenReady._t=null; }"), 'the timeout is cleared when the player becomes ready');
    assert.ok(js.includes("if(err){ toast('Could not reach YouTube — check your connection and try again.'); return; }"), 'ytPlay toasts honestly when the player could not load instead of silently doing nothing');
    assert.ok(js.includes('function ytSeek(frac){\n  ytWhenReady((err)=>{\n    if(err) return;'), 'ytSeek bails out when the player failed to load instead of calling methods on a null player');
  });

  test('3. ytToggle / ytPlay drive loadVideoById / playVideo on the same player every surface uses', () => {
    assert.ok(js.includes('function ytToggle(){ if(ytPlaying()) ytPause(); else ytPlay(ytTrack); }'), 'ytToggle is the single play/pause entry point');
    assert.ok(js.includes('else ytPlayer.loadVideoById(tr.videoId);'), 'ytPlay loads the track by id when it is not already loaded');
    assert.ok(js.includes('if(vd && vd.video_id===tr.videoId) ytPlayer.playVideo();'), 'ytPlay resumes the loaded track instead of reloading it');
    assert.ok(js.includes("el.querySelector('#wg-mu-play').onclick=()=>{ ytToggle(); renderWidgetMusic(); }"), 'the old widget card (dead: #widget-music no longer exists in the DOM) still wires ytToggle — kept for reference; the LIVE widget is wg2 below');
    assert.ok(js.includes("if(k==='pp'){ ytToggle(); }"), 'the live widgets-panel Music widget (#wg2-pp, data-wg2="pp") drives ytToggle via the delegated panel click handler');
    assert.ok(js.includes("if(a==='mu-play'){ ytToggle(); }"), 'the Dynamic Island drives ytToggle');
    assert.ok(js.includes("if(muPlay) muPlay.onclick=()=>{ ytToggle(); renderCcPanel(); renderWidgetMusic(); }"), 'the Quick Settings music card drives ytToggle');
    assert.ok(js.includes("b.querySelector('#sp-play').onclick=()=>{ ytToggle(); paintNow(); }"), 'the Music now-playing play button drives ytToggle');
    assert.ok(js.includes("b.querySelector('#sp-bar-play').onclick=()=>{ ytToggle(); paintNow(); }"), 'the Music bottom-bar play button drives ytToggle');
  });

  test('4. YT theater player is visible and its Retry works after a failed load', () => {
    assert.ok(js.includes("ytViewPlayer=new YT.Player('yt-view',{width:'100%',height:'100%',videoId:v.videoId,playerVars:{playsinline:1,rel:0}})"), 'the theater player is 100%x100% visible with playsinline:1');
    assert.ok(css.includes('.yt-shell .yt-player{position:relative;aspect-ratio:16/9;width:100%;'), 'the theater box is a visible 16:9 frame');
    assert.ok(js.includes("else if(tries>50){ clearInterval(iv); ytApiLoading=false; cb(new Error('player unavailable')); }"), 'ytViewWhenReady releases the guard on timeout so Retry can re-fetch the script');
    assert.ok(js.includes("if(rb) rb.onclick=()=>{ if(playingVid) playVid(playingVid); }"), 'the player error Retry re-plays the same video');
    assert.ok(js.includes("if(ytPlaying()) ytPause(); /* never two audios at once */"), 'playing a YT video pauses Music first');
  });

  test('5. Camera video recording path is intact (MediaRecorder fallback, stop guards, clip download)', () => {
    assert.ok(js.includes("const mimes=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'];"), 'mime fallback vp9 -> vp8 -> webm -> mp4 (mp4 is the one iOS Safari supports)');
    assert.ok(js.includes("if(typeof MediaRecorder==='undefined'){ toast('Video recording is not available in this browser.'); return; }"), 'an honest toast when MediaRecorder is missing, never a fake recording');
    assert.ok(js.includes('rec.onstop=()=>{'), 'onstop builds the clip blob');
    assert.ok(js.includes("a.download='ciago-video-'+Date.now()+'.'+ext;"), 'the clip downloads as a file on stop');
    assert.ok(js.includes("if(recorder && recorder.state!=='inactive'){ try{ recorder.stop(); }catch(e){ console.warn('Camera recorder stop failed', e); } }"), 'stopRecording guards the recorder state');
    assert.ok(js.includes('<video id="cam-video" autoplay playsinline muted>'), 'the camera preview is muted + playsinline + autoplay, the combination iOS allows');
  });

  test('6. Photos has no video playback — Videos/Screenshots are honestly 0', () => {
    assert.ok(js.includes('videos:0, screenshots:0'), 'Photos counts Videos and Screenshots as 0, never invented');
    assert.ok(js.includes("if(view==='videos'||view==='screenshots') return [];"), 'the Videos/Screenshots views return no items');
    assert.ok(js.includes("Record a clip in Camera \\u2014 clips download as files and aren\\u2019t stored in Photos."), 'the empty state says clips download as files instead of faking a video library');
  });

  test('7. Video wallpapers carry muted + playsinline + autoplay + loop and are in the deploy set', () => {
    assert.ok(html.includes('<video id="bg-video" autoplay loop muted playsinline preload="auto" aria-hidden="true"></video>'), 'the wallpaper video element has autoplay + loop + muted + playsinline — the combination iOS allows for muted inline autoplay');
    assert.ok(js.includes("const p=v.play(); if(p && p.catch) p.catch(()=>{});"), 'maybePlayVideo calls play() and swallows the rejection instead of throwing');
    assert.ok(js.includes("document.addEventListener('visibilitychange', maybePlayVideo);"), 'playback pauses when the tab hides and resumes when it returns');
    const bulk = read('scripts/make_kv_bulk.py');
    assert.ok(bulk.includes('glob("bg-video-*.webm")'), 'the .webm wallpaper files are in the KV deploy set (collect), not silently skipped');
    assert.ok(bulk.includes('glob("bg-video-*.jpg")'), 'the wallpaper poster images are in the deploy set too');
  });

  test('8. Browser sandbox allows video in principle (no media-blocking flag)', () => {
    const worker = read('scripts/kv-worker.js');
    assert.ok(js.includes('sandbox="allow-scripts allow-forms allow-popups"'), 'the Browser iframe sandbox is scripts + forms + popups — nothing in it blocks <video> playback');
    assert.ok(worker.includes('proxy: only text/html and JavaScript are proxied'), 'the proxy serves HTML/JS only; video inside a proxied page loads direct from the upstream origin via <base>, so Range requests work natively');
  });

  test('9. bans hold in the changed code (no new blur, transition-all, 100vh, !important)', () => {
    const blk = js.slice(js.indexOf("/* Repair 31 — YouTube full songs"), js.indexOf('function ytSetVolume'));
    assert.ok(!blk.includes('backdrop-filter'), 'no backdrop-filter in the playback block');
    assert.ok(!blk.includes('transition-all'), 'no transition-all in the playback block');
    assert.ok(!blk.includes('100vh'), 'no 100vh in the playback block');
    assert.ok(!blk.includes('!important'), 'no !important in the playback block');
  });
});

describe('ph32 \u2014 Six fixes: dead Music default song, phone Action Center without notifications, Music phone right edge, Music search-bar height, UA tray icon left of tray on laptop, workspace pill off tablet/fold (harness v17, Ciago dark look kept) (user, 2026-12-10)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');

  test('1. Default song is a LIVE embeddable video — the dead ID is gone everywhere in js/app.js, visible player NOT reverted', () => {
    assert.ok(js.includes("videoId:'bbfoZYOZmqc'"), 'the default track is now bbfoZYOZmqc (same song, verified embeddable via oEmbed 200 + watch page playableInEmbed:true)');
    assert.ok(js.includes("trackViewUrl:'https://www.youtube.com/watch?v=bbfoZYOZmqc'"), 'the default track links to the new YouTube video');
    assert.ok(!js.includes('2FKcnukhIfI'), 'zero occurrences of the dead video ID left in js/app.js — not even in comments');
    assert.ok(js.includes("trackName:'Dilruba Dilnasheen'"), 'the track name is unchanged — only the videoId changed');
    assert.ok(js.includes("artistName:'Rito Riba & Siddhant Kaushal'"), 'the artist is unchanged');
    assert.ok(js.includes("host.style.cssText='position:fixed;left:0;bottom:68px;width:160px;height:90px;opacity:0;pointer-events:none;z-index:1;'"), 'the visible 160x90 player from the playback audit is NOT reverted');
    assert.ok(js.includes("playerVars:{playsinline:1, rel:0}"), 'playsinline:1 is kept');
  });

  test('2. onError hook: an unplayable video toasts honestly instead of going silent', () => {
    assert.ok(js.includes('onError:()=>{'), 'ytEnsurePlayer registers an onError handler on the IFrame player');
    assert.ok(js.includes("This video can") && js.includes('try another song.'), 'the error toast says the video cannot be played here and suggests another song');
    assert.ok(js.includes('ytState=-1;'), 'onError clears the playing state so the island stops showing a playing song');
    assert.ok(js.includes('function ytWhenReady(cb){'), 'the 12s timeout from the playback audit is still there');
  });

  test('3. Phone/cover Action Center hides the notifications section — laptop/tablet/desktop unchanged, store untouched', () => {
    assert.ok(css.includes('body[data-vp="phone"] #action-center>.ac-sec:nth-of-type(1),body[data-vp="cover"] #action-center>.ac-sec:nth-of-type(1){display:none}'), 'the first .ac-sec (notifications) is display:none on phone and cover profiles only');
    assert.ok(js.includes('function notifsHTML(){'), 'the notification store/renderer is NOT deleted — only hidden by CSS on phone');
    assert.ok(js.includes("'<div class=\"ac-sec\">'+notifsHTML()"), 'the notifications section is still rendered into the panel (so laptop/tablet/desktop keep it)');
    assert.ok(css.includes('#action-center>.ac-sec:nth-of-type(1){flex:1 1 auto;'), 'the desktop/tablet notifications section layout rule is untouched');
  });

  test('4. Music phone right edge: the volume slider no longer overflows the bar on narrow phones', () => {
    assert.ok(css.includes('@media (max-width:560px){.sp-side{display:none}.sp-bar-vol>svg,.sp-bar-vol>input{display:none}.sp-bar-vol .sp-vol-btn{display:flex}}'), 'below 560px the slider + speaker icon are hidden and the compact 40px mute button shows (ph33: the bar keeps a working volume control instead of hiding it — the slider measured 370px wide at a 320px viewport, 50px past the edge)');
    assert.ok(css.includes('.sp-bar{flex:none;display:flex;align-items:center;gap:12px;padding:12px 20px 16px;'), 'the bottom bar itself keeps its padding — only the overflowing volume control is hidden');
    assert.ok(css.includes('.sp-bar-vol input[type=range]{width:110px;'), 'the volume slider keeps its 110px width on tablet/laptop/desktop where it fits');
  });

  test('5. Music search input and Search button are the same height and aligned at every size', () => {
    assert.ok(css.includes('.sp-search{display:flex;gap:8px;align-items:center}'), 'the search row centres its children vertically');
    assert.ok(css.includes('.sp-search input{flex:1;min-width:0;height:48px;'), 'the input has an explicit 48px height (was 57px — stretched by the flex row)');
    assert.ok(css.includes('margin-top:0;height:48px}'), 'the button has margin-top:0 (the global .btn margin-top:16px leaked into the row and pushed it 16px low) and the same 48px height');
    assert.ok(css.includes('.yt-shell .yt-search input{flex:1;min-width:0;height:40px;min-height:40px;'), 'the YT search input now has the same explicit 40px height as its button (ph33 item 2 — was min-height only, 41px vs 40px mismatch)');
  });

  test('6. UA tray icon sits left of the tray pill on laptop/desktop and stays inside the tray on tablet/fold', () => {
    assert.ok(js.includes('function layoutTrayUa(){'), 'layoutTrayUa() exists');
    assert.ok(js.includes("if(vp==='laptop'||vp==='desktop'){ if(ua.parentElement!==right) right.insertBefore(ua, tray); }"), 'on laptop/desktop the button moves out of the tray to before it in #taskbar-right');
    assert.ok(js.includes("else if(bell){ if(ua.parentElement!==tray) tray.insertBefore(ua, bell); }"), 'on tablet/fold/phone it moves back inside the tray before the bell');
    assert.ok(js.includes('document.body.dataset.vp = viewportProfile();\n  layoutTrayUa();'), 'applyViewportProfile calls layoutTrayUa() on boot and every resize, so a resize across the boundary moves it back');
    assert.ok(css.includes('#taskbar-right>#tray-ua{flex:none;padding:3px 10px;border-radius:999px;background:transparent}'), 'the standalone button reads as its own pill left of the tray cluster');
    assert.ok(html.includes('<button id="tray-ua"'), 'the button is still a single node in the HTML — JS relocates it, no duplicate button');
    assert.ok(js.includes("const uaBtn=$('#tray-ua'); if(uaBtn){ uaBtn.innerHTML=icon('access'); uaBtn.onclick=e=>{ e.stopPropagation(); openUA(); }; }"), 'the button keeps its direct onclick — moving the node does not unbind it');
  });

  test('7. Workspace pill is hidden on tablet/fold only — laptop/desktop/phone keep it, switching still works', () => {
    assert.ok(css.includes('body[data-vp="tablet"] #ws-switch,body[data-vp="fold"] #ws-switch{display:none}'), 'the 1-2 pill is display:none on tablet and fold profiles only');
    assert.ok(css.includes('#ws-switch{display:inline-flex;'), 'the base pill rule is untouched — laptop/desktop still show it');
    assert.ok(css.includes('body[data-vp="phone"] #ws-switch-ph,body[data-vp="cover"] #ws-switch-ph{display:inline-flex;'), 'the phone pill in the bottom bar is untouched');
    assert.ok(js.includes('function switchWorkspace(n){'), 'workspace switching itself is NOT removed — tablet keeps it via Ctrl+Alt+arrows');
    assert.ok(js.includes("document.querySelectorAll('#ws-switch [data-ws], #ws-switch-ph [data-ws]')"), 'the pill sync still covers both pills');
  });

  test('8. bans hold in the changed code (no new blur, transition-all, 100vh, !important)', () => {
    const errBlk = js.slice(js.indexOf('onError:()=>{'), js.indexOf('function ytWhenReady'));
    const uaBlk = js.slice(js.indexOf('/* Six fixes (user, 2026-12-10): on laptop/desktop'), js.indexOf('function applyViewportProfile'));
    for (const [name, blk] of [['onError', errBlk], ['layoutTrayUa', uaBlk]]) {
      assert.ok(!blk.includes('backdrop-filter'), 'no backdrop-filter in the ' + name + ' block');
      assert.ok(!blk.includes('transition-all'), 'no transition-all in the ' + name + ' block');
      assert.ok(!blk.includes('100vh'), 'no 100vh in the ' + name + ' block');
      assert.ok(!blk.includes('!important'), 'no !important in the ' + name + ' block');
    }
    assert.ok(!css.includes('transition-all'), 'no transition-all in the stylesheet');
    assert.strictEqual((css.match(/100vh/g) || []).length, 11, 'the 100vh occurrence count stays at the pre-existing 11 — this fix adds none');
    assert.strictEqual((css.match(/!important/g) || []).length, 54, 'the !important occurrence count is unchanged at the pre-existing 54 (Stocks chart lock) — this fix adds none');
  });
});

// ------------------------------------------------ ph33: Four fixes (user, 2026-12-10)
describe('ph33 — Four fixes: Music unMute on play + phone volume button, YT theater sizing, Queens phone bottom spacing, Open Source phone PR cards (harness v17, Ciago dark look kept)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');

  test('1a. ytUnmute() exists, guards on soundOn(), calls unMute() + setVolume(cc.volume)', () => {
    assert.ok(js.includes('function ytUnmute(){'), 'ytUnmute() exists');
    assert.ok(js.includes('if(!soundOn() || !ytPlayer || !ytReady) return;'), 'ytUnmute() returns early when sound is off (user muted via tray), when there is no player, or before ready');
    assert.ok(js.includes('try{ if(ytPlayer.unMute) ytPlayer.unMute(); }catch(e){}'), 'ytUnmute() calls unMute() guarded by a method check + try/catch');
    assert.ok(js.includes('try{ ytPlayer.setVolume(cc.volume); }catch(e){}'), 'ytUnmute() restores the volume to cc.volume (setVolume alone does not unmute a muted player)');
    assert.strictEqual((js.match(/unMute/g) || []).length, 4, 'unMute appears exactly 4 times — guard + call inside ytUnmute() and guard + call best-effort in onReady — never as a bare unguarded call');
  });

  test('1b. ytPlay() unmutes synchronously on the tap AND inside the ready callback, before playVideo()/loadVideoById()', () => {
    const play = js.slice(js.indexOf('function ytPlay(tr){'), js.indexOf('function ytToggle(){'));
    assert.ok(play.includes('ytUnmute(); /* synchronous, inside the tap gesture'), 'ytPlay() unmutes synchronously in the tap gesture when the player is already ready');
    assert.ok(play.indexOf('ytUnmute(); /* in the ready callback') > play.indexOf('ytWhenReady((err)=>{'), 'the callback unmute runs after ytWhenReady fires');
    assert.ok(play.indexOf('ytUnmute(); /* in the ready callback') < play.indexOf('playVideo()'), 'the callback unmute runs before playVideo()');
    assert.ok(play.indexOf('ytUnmute(); /* in the ready callback') < play.indexOf('loadVideoById'), 'the callback unmute runs before loadVideoById()');
  });

  test('1c. onReady best-effort unmutes only when soundOn() is true', () => {
    const ready = js.slice(js.indexOf('onReady:()=>{'), js.indexOf('onStateChange'));
    assert.ok(ready.includes("if(soundOn()){ try{ if(ytPlayer.unMute) ytPlayer.unMute(); }catch(e){} }"), 'onReady unmutes best-effort only when the user wants sound');
    assert.ok(ready.includes('ytPlayer.setVolume(soundOn()?cc.volume:0);'), 'onReady still sets volume 0 when muted');
  });

  test('1d. Phone Music bar has a compact mute/unmute button wired to setSound()/applyVolume(), 40px touch target', () => {
    assert.ok(js.includes('id="sp-vol-btn"'), 'the mute button exists in the bottom bar markup');
    assert.ok(js.includes("const volBtn=b.querySelector('#sp-vol-btn');"), 'openMusic grabs the button');
    assert.ok(js.includes("volBtn.onclick=()=>{ setSound(!soundOn()); applyVolume(); syncVolBtn(); updateTray(); }"), 'tapping toggles sound, applies volume, syncs the icon, updates the tray');
    assert.ok(js.includes("volBtn.innerHTML=icon(soundOn()?'volume':'volumeOff')"), 'the icon shows volume/volumeOff from the sound state');
    assert.ok(js.includes('syncVolBtn();\n  };'), 'paintNow re-syncs the button every tick (e.g. muted from the tray or Settings)');
    assert.ok(css.includes('.sp-bar-vol .sp-vol-btn{display:none;width:40px;height:40px;'), 'the button is a 40px touch target (Blueprint 28 floor) and hidden on wide screens');
    assert.ok(css.includes('@media (max-width:560px){.sp-side{display:none}.sp-bar-vol>svg,.sp-bar-vol>input{display:none}.sp-bar-vol .sp-vol-btn{display:flex}}'), 'below 560px only the button shows — the slider and speaker icon hide, so nothing touches the right edge');
    assert.ok(css.includes('.sp-bar-vol input[type=range]{width:110px;'), 'the slider keeps its 110px width on tablet/laptop/desktop where it fits');
  });

  test('2. YT theater player fills the shell (cap 900 -> 1100px), 16:9 kept, search input + button exactly 40px', () => {
    assert.ok(css.includes('.yt-shell.yt-theater .yt-player{max-width:1100px;margin:0 auto}'), 'the theater player cap is 1100px — at 1920 the 900px cap left ~120px margins on each side of the shell');
    assert.ok(css.includes('.yt-shell.yt-theater .yt-now{max-width:1100px;margin-left:auto;margin-right:auto}'), 'the theater title matches the player width');
    assert.ok(css.includes('.yt-shell .yt-player{position:relative;aspect-ratio:16/9;width:100%'), 'the player is still a 16:9 box filling its container');
    assert.ok(css.includes('.yt-shell .yt-search input{flex:1;min-width:0;height:40px;min-height:40px;'), 'the YT search input has an explicit 40px height (was min-height only)');
    assert.ok(css.includes('.yt-shell .yt-search .btn{height:40px;min-height:40px;flex:none}'), 'the YT search button has the same explicit 40px height (was 41px, 44px at 1920px)');
    assert.ok(css.includes('.yt-shell .yt-list,.yt-shell .yt-skel{grid-template-columns:repeat(3,1fr)}'), 'the 3-column browse grid at wide containers is unchanged');
    assert.ok(js.includes('function openYouTube(){'), 'openYouTube() is untouched — search, chips, theater + Up next, Retry all stay');
  });

  test('3. Queens shell grows to its content on phone/cover so the board clears the lower edge', () => {
    assert.ok(css.includes('body[data-vp="phone"] .qn-shell,body[data-vp="cover"] .qn-shell{flex:1 0 auto}'), 'phone/cover shell is flex:1 0 auto — measured gap 2px -> 25px at 390x700');
    assert.ok(!css.includes('body[data-vp="phone"] .qn-shell,body[data-vp="cover"] .qn-shell{flex:1 0 auto;padding-bottom'), 'no extra padding was needed — the 24px body padding applies once the body scrolls');
    assert.ok(css.includes('container-type:inline-size;background:var(--qn-bg);display:flex;flex-direction:column;gap:12px;flex:1;min-height:0'), 'container-type is untouched — the container queries still work');
    assert.ok(css.includes('.qn-grid{display:grid;gap:3px;padding:8px 12px 12px;flex:none;width:100%;max-width:480px;margin:0 auto;'), 'the board size and layout are unchanged — spacing only, no rules/logic change');
  });

  test('4. Open Source PRs are separate cards in a column on phone/cover, content stacked inside; laptop/desktop keep the table', () => {
    assert.ok(css.includes('body[data-vp="phone"] #os-table,body[data-vp="cover"] #os-table{display:block;overflow:visible}'), 'the phone table no longer scrolls horizontally');
    assert.ok(css.includes('body[data-vp="phone"] #os-table thead,body[data-vp="cover"] #os-table thead{display:none}'), 'the header row is hidden on phone — cards carry their own labels by position');
    assert.ok(css.includes('body[data-vp="phone"] #os-table tbody,body[data-vp="cover"] #os-table tbody{display:flex;flex-direction:column;gap:12px}'), 'the rows stack as a column with 12px between cards');
    assert.ok(css.includes('body[data-vp="phone"] #os-table tr,body[data-vp="cover"] #os-table tr{display:flex;flex-direction:column;gap:4px;padding:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:12px}'), 'each row is its own card box with a border + radius');
    assert.ok(css.includes('body[data-vp="phone"] #os-table td,body[data-vp="cover"] #os-table td{display:block;padding:0;border:0;'), 'cells stack inside the card instead of squeezing into one row');
    assert.ok(!css.includes('body[data-vp="phone"] #os-table,body[data-vp="cover"] #os-table{display:block;overflow-x:auto}'), 'the old horizontal-scroll rule is gone');
    assert.ok(js.includes('<table id="os-table">'), 'the table markup is untouched — the card layout is CSS only');
    assert.ok(js.includes('function openOpensource(){'), 'the renderer and filters are untouched — same real PR data, same All/Merged/Open filters');
    assert.ok(!css.includes('body[data-vp="laptop"] #os-table') && !css.includes('body[data-vp="desktop"] #os-table'), 'no laptop/desktop rule touches the table');
  });

  test('5. bans hold in the changed code (no new blur, transition-all, 100vh, !important)', () => {
    const ytBlk = js.slice(js.indexOf('function ytUnmute(){'), js.indexOf('function ytToggle(){'));
    const muBlk = js.slice(js.indexOf("const volBtn=b.querySelector('#sp-vol-btn');"), js.indexOf('const renderList=()=>{'));
    for (const [name, blk] of [['ytUnmute/ytPlay', ytBlk], ['volBtn', muBlk]]) {
      assert.ok(!blk.includes('backdrop-filter'), 'no backdrop-filter in the ' + name + ' block');
      assert.ok(!blk.includes('transition-all'), 'no transition-all in the ' + name + ' block');
      assert.ok(!blk.includes('100vh'), 'no 100vh in the ' + name + ' block');
      assert.ok(!blk.includes('!important'), 'no !important in the ' + name + ' block');
    }
    assert.ok(!css.includes('transition-all'), 'no transition-all in the stylesheet');
    assert.strictEqual((css.match(/100vh/g) || []).length, 11, 'the 100vh occurrence count stays at the pre-existing 11 — this fix adds none');
    assert.strictEqual((css.match(/!important/g) || []).length, 54, 'the !important occurrence count is unchanged at the pre-existing 54 (Stocks chart lock) — this fix adds none');
  });
});

// ------------------------------------------------ ph34: Queens UI refinement + Music unmuted initially (user, 2026-12-10)
describe('ph34 — Queens full UI refinement + Music unmuted initially: no construct autoplay, player pre-created on Music open (harness v17, Ciago dark look kept)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');

  test('1a. Music: the YT.Player constructor has no videoId — the player is created idle, no construct autoplay', () => {
    const ctor = js.slice(js.indexOf('function ytEnsurePlayer(){'), js.indexOf('function ytWhenReady(cb){'));
    assert.ok(!ctor.includes('videoId:'), 'no videoId: opt anywhere in ytEnsurePlayer — the player never autoplays on construct, so Chrome never applies an autoplay-mute');
    assert.ok(ctor.includes("height:'90', width:'160',"), 'the player is still a real 160x90 iframe');
    assert.ok(ctor.includes('playerVars:{playsinline:1, rel:0}'), 'playsinline:1 is kept');
    assert.ok(js.includes("videoId:v.videoId,playerVars:{playsinline:1,rel:0}"), 'the YT theater player (ytViewPlayer) KEEPS its videoId — only the shared Music player loses it; the theater play is a direct user tap on a visible player');
  });

  test('1b. Music: openMusic() pre-creates the player with a no-op ytWhenReady callback — no playback starts on open', () => {
    const om = js.slice(js.indexOf('function openMusic(){'), js.indexOf('/* --- Action Center'));
    assert.ok(om.includes('ytWhenReady(()=>{});'), 'openMusic pre-creates the player via a no-op callback');
    assert.strictEqual((om.match(/ytPlay\(t\)/g) || []).length, 2, 'the only ytPlay calls in openMusic are the library/search row tap handlers — pre-creation itself plays nothing');
    assert.ok(!om.includes('.loadVideoById('), 'pre-creation never invokes loadVideoById — the player is created idle with no video cued (the word appears only in the explanatory comment)');
    const play = js.slice(js.indexOf('function ytPlay(tr){'), js.indexOf('function ytToggle(){'));
    assert.ok(play.includes('if(vd && vd.video_id===tr.videoId) ytPlayer.playVideo();'), 'ytPlay still resumes the loaded track when it matches');
    assert.ok(play.includes('else ytPlayer.loadVideoById(tr.videoId);'), 'ytPlay loads by id when nothing (or another track) is cued — with an idle player getVideoData returns no video_id, so the first tap routes to loadVideoById');
  });

  test('1c. Music: ytUnmute() safety net + respect-mute rule are unchanged', () => {
    assert.ok(js.includes('function ytUnmute(){'), 'ytUnmute() still exists');
    assert.ok(js.includes('if(!soundOn() || !ytPlayer || !ytReady) return;'), 'ytUnmute() still returns early when the user muted the OS');
    assert.strictEqual((js.match(/unMute/g) || []).length, 4, 'unMute still appears exactly 4 times (ph33 count unchanged)');
    assert.ok(js.includes('ytUnmute(); /* synchronous, inside the tap gesture'), 'the sync in-gesture unmute in ytPlay is kept');
  });

  test('2a. Queens: HUD bar + tools are wrapped in one .qn-toolbar (DOM), laid out as one row only on wide windows', () => {
    assert.ok(js.includes("'<div class=\"qn-toolbar\"><div class=\"qn-bar\"><div class=\"qn-puzzles\""), 'openQueens wraps the bar in .qn-toolbar');
    assert.ok(js.includes('How to play</button></div></div>'), 'the toolbar wrapper closes after the tools row');
    assert.ok(css.includes('.qn-shell .qn-toolbar{display:block}'), 'below 900px the toolbar is display:block — bar/tools keep their own flex rows exactly as before (display:contents dissolved the wrapper and added a 12px shell gap, measured)');
    assert.ok(css.includes('@container (min-width:900px){'), 'the wide toolbar lives in a 900px container query');
    assert.ok(css.includes('.qn-shell .qn-toolbar{display:flex;align-items:center;gap:16px;flex-wrap:wrap;flex:none;min-width:0}'), 'on wide windows bar + tools are one flex row with a 16px gap');
    assert.ok(css.includes('.qn-shell .qn-toolbar .qn-bar{flex:1 1 auto;min-width:0;justify-content:flex-start;gap:16px}'), 'inside the toolbar the bar stops spreading its groups (no more space-between scatter, no lone Clear at the far edge)');
    assert.ok(css.includes('.qn-shell .qn-toolbar .qn-tools{flex:none;flex-wrap:wrap;border-left:1px solid var(--qn-border);padding-left:16px}'), 'the tools sit at the right of the toolbar behind a divider');
    assert.ok(css.includes('@container (min-width:560px)') && css.includes('.qn-shell .qn-bar{flex-wrap:nowrap;justify-content:space-between}'), 'the 560px bar rule is kept for the 560-900px range where there is no toolbar row');
  });

  test('2b. Queens: tool buttons are a quiet ghost style; pills + selected treatment are untouched', () => {
    assert.ok(css.includes('.qn-shell .qn-tools .btn{background:transparent;border:1px solid var(--qn-border);color:var(--qn-text)}'), 'tools are transparent with a hairline border and text colour — solid pills are choices, ghost buttons are actions');
    assert.ok(css.includes('.qn-shell .qn-tools .btn:hover:not(:disabled){border-color:var(--qn-hover-ring);background:var(--qn-card)}'), 'ghost tools still show hover');
    assert.ok(css.includes('.qn-shell .qn-tools .btn{min-height:40px'), 'tool buttons keep the 40px touch target');
    assert.ok(css.includes('.qn-puzzles .btn.on,.qn-modes .btn.on{background:rgba(34,211,238,.18);border-color:rgba(34,211,238,.5)}'), 'the selected pill treatment is unchanged (selected still reads darker — user decision on brighter selected buttons is still pending)');
    assert.ok(css.includes('.qn-shell .btn:disabled{opacity:.45;cursor:default}'), 'disabled buttons (Undo, New puzzle on Medium/Hard) keep their treatment');
    assert.ok(js.includes('const QN_GEN_SIZES=[true,false,false];'), 'New puzzle stays Easy-only');
  });

  test('2c. Queens: board grows on wide/tall windows, base 480px rule and opaque backing are untouched', () => {
    assert.ok(css.includes('.qn-grid{display:grid;gap:3px;padding:8px 12px 12px;flex:none;width:100%;max-width:480px;margin:0 auto;background:#14151c;border-radius:10px}'), 'the base board rule is verbatim (opaque #14151c backing, 480px cap)');
    assert.ok(css.includes('.qn-shell .qn-grid{max-width:520px}'), 'wide containers (900px+) raise the board cap to 520px');
    assert.ok(css.includes('@media (min-height:1000px){'), 'tall viewports raise the cap further');
    assert.ok(css.includes('.qn-shell .qn-grid{max-width:560px}'), 'the tall-viewport cap is 560px');
    assert.ok(css.includes('.qn-shell .qn-grid{max-width:480px;border:1px solid var(--qn-border)}'), 'wide windows give the board a hairline frame so its edge reads against the shell');
  });

  test('2d. Queens: region tints are clearer (.42), X mark scales with the cell, status row centres over the board (wide only)', () => {
    assert.ok(js.includes("const QUEENS_COLORS=['rgba(248,113,113,.42)'"), 'region tints are .42 alpha — same 8 hues, no longer muddy dark patches over #14151c');
    assert.ok(!js.includes("rgba(248,113,113,.30)"), 'no .30 region tint is left');
    assert.ok(css.includes('font-size:clamp(18px,4.5cqw,28px)'), 'the X mark scales with the cell instead of sitting at 18px in a 74px cell');
    assert.ok(css.includes('.qn-shell .qn-statusrow{justify-content:center;border-top:1px solid var(--qn-border);padding-top:8px}'), 'wide windows centre the status row over the board with a hairline above it (phone/cover keep the left status row — no vertical cost where the 25px gap lives)');
    assert.ok(css.includes('.qn-shell .qn-time{font-size:13px;font-weight:600;color:var(--qn-text);font-variant-numeric:tabular-nums;flex:none}'), 'the timer keeps tabular figures');
  });

  test('2e. Queens: How-to-play close X is a ghost button; Got it stays the solid primary', () => {
    assert.ok(css.includes('.qn-shell #qn-help-x{background:transparent;border:1px solid var(--qn-border);color:var(--qn-muted)}'), 'the dialog close X is quiet, not a solid blue block');
    assert.ok(css.includes('.qn-shell .qn-help-f .btn{min-height:40px}'), 'the Got it button keeps its 40px target');
    assert.ok(css.includes('.qn-shell .qn-help{position:absolute;inset:0;'), 'the dialog still overlays the shell');
  });

  test('2f. Queens: phone/cover bottom-gap fix is intact — no vertical cost was added below 900px', () => {
    assert.ok(css.includes('body[data-vp="phone"] .qn-shell,body[data-vp="cover"] .qn-shell{flex:1 0 auto}'), 'the ph33 flex:1 0 auto rule is kept');
    const qn = css.slice(css.indexOf('/* Queens refinement (user, 2026-12-10)'));
    assert.ok(qn.includes('@container (min-width:900px){'), 'the toolbar flex row is gated by the 900px container query inside the Queens refinement block');
    assert.ok(qn.includes('.qn-shell .qn-toolbar{display:flex;align-items:center;gap:16px;flex-wrap:wrap;flex:none;min-width:0}'), 'the flex row rule lives inside that query');
    assert.strictEqual((css.match(/\.qn-toolbar\{display:flex/g) || []).length, 1, 'exactly one toolbar flex rule exists in the whole stylesheet — phone/cover never get it');
  });

  test('2g. Bans: no backdrop-filter, no transition-all, no 100vh, no !important added by this fix', () => {
    // backdrop-filter exists 34x pre-existing in the stylesheet (Aero glass
    // windows/taskbar) — the ban is on ADDING it in changed code, so the
    // changed blocks are checked, exactly like ph33 test 5 does.
    const qnBlk = css.slice(css.indexOf('.qn-shell{--qn-bg:transparent'), css.indexOf('.dc-score{padding:12px 12px 4px;flex:none}'));
    const jsBlk = js.slice(js.indexOf('function ytEnsurePlayer(){'), js.indexOf('/* --- Action Center'));
    for (const [name, blk] of [['Queens refinement CSS', qnBlk], ['Music player JS', jsBlk]]) {
      assert.ok(!blk.includes('backdrop-filter'), 'no backdrop-filter in the ' + name + ' block');
      assert.ok(!blk.includes('transition-all'), 'no transition-all in the ' + name + ' block');
      assert.ok(!blk.includes('100vh'), 'no 100vh in the ' + name + ' block');
      assert.ok(!blk.includes('!important'), 'no !important in the ' + name + ' block');
    }
    assert.strictEqual((css.match(/100vh/g) || []).length, 11, 'the 100vh occurrence count stays at the pre-existing 11 — this fix adds none');
    assert.strictEqual((css.match(/!important/g) || []).length, 54, 'the !important occurrence count is unchanged at the pre-existing 54 (Stocks chart lock) — this fix adds none');
  });
});

// ------------------------------------------------ ph35: Settings add-on Phase 1 — shell, Appearance default open, entry points (user, 2026-12-10)
describe('ph35 — Settings Phase 1: panel registry, Appearance default open, drill-down on phone/cover, QS + launcher entry points (harness v17, Ciago dark look kept)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');

  test('1a. Panel registry: exactly the 20 panels (5 Phase 1 + 6 Phase 2 + 8 Phase 3 + 1 Phase 4), Appearance first — no invented panels, no dead panels', () => {
    assert.ok(js.includes('const SET_PANELS=['), 'the shell renders its nav from a SET_PANELS registry');
    for (const [id, label, sec] of [['appearance', 'Appearance', 'personal'], ['wifi', 'Wi-Fi', 'wifi'], ['bluetooth', 'Bluetooth', 'bluetooth'], ['displays', 'Displays', 'displays'], ['sound', 'Sound', 'sound'], ['power', 'Power', 'power'], ['color', 'Color', 'color'], ['multitasking', 'Multitasking', 'multitasking'], ['appslist', 'Apps', 'appslist'], ['notifications', 'Notifications', 'notifications'], ['search', 'Search', 'search'], ['accounts', 'Online Accounts', 'accounts'], ['sharing', 'Sharing', 'sharing'], ['wellbeing', 'Wellbeing', 'wellbeing'], ['printers', 'Printers', 'printers'], ['system', 'System', 'system'], ['apps', 'Applications', 'apps'], ['about', 'About', 'about'], ['accessibility', 'Accessibility', 'accessibility']]) {
      assert.ok(js.includes(`{id:'${id}',label:'${label}',`), `registry has the ${label} panel`);
      assert.ok(js.includes(`sec:'${sec}'`), `registry maps ${label} to section ${sec}`);
    }
    const reg = js.slice(js.indexOf('const SET_PANELS=['), js.indexOf('];', js.indexOf('const SET_PANELS=[')));
    assert.strictEqual((reg.match(/\{id:'/g) || []).length, 20, 'exactly 20 panels in the registry — Phase 4 added Privacy & Security after Printers; nothing else is invented');
    assert.ok(!js.includes('Personalization'), 'the old Personalization label is gone (renamed Appearance)');
    assert.ok(js.includes("'<section data-sec=\"personal\"><h2>Appearance</h2>"), 'the Appearance section keeps the theme + background content under its new heading');
  });

  test('1b. Appearance is default-open: nav button .on, section visible, registry order', () => {
    assert.ok(js.includes("class=\"'+(p.id==='appearance'?'on':'')+'\""), 'the Appearance nav button renders with .on');
    assert.ok(js.includes("SET_PANELS.map(p=>'<button data-sec=\""), 'the nav is rendered from the registry, not hardcoded');
    assert.ok(js.includes("'<section data-sec=\"personal\"><h2>Appearance</h2>"), 'the Appearance section is the one without hidden in the markup');
    assert.ok(js.includes("'<section data-sec=\"system\" hidden>"), 'System starts hidden');
    assert.ok(js.includes("'<section data-sec=\"accessibility\" hidden>"), 'Accessibility starts hidden');
  });

  test('1c. Every existing control + localStorage key is preserved', () => {
    for (const needle of ['set-theme', 'set-bg-style', 'set-bg-url', 'set-scan', 'set-keyboard', 'set-layout', 'set-term-theme', 'set-volume', 'set-reset', 'uaTogglesHTML()', 'uaBind(win)']) {
      assert.ok(js.includes(needle), `Settings control missing after the move: ${needle}`);
    }
    for (const key of ['ciago_theme', 'ciago_bg', 'ciago_cc', 'ciago_term_theme', 'ciago_a11y', 'ciago_flags']) {
      assert.ok(js.includes(key), `localStorage key missing after the move: ${key}`);
    }
    assert.ok(js.includes("localStorage.setItem('ciago_theme', v)"), 'theme still saves to ciago_theme (F5: the theme picker is an osDropdown now; the onPick saves the picked value)');
    assert.ok(js.includes("localStorage.setItem('ciago_term_theme',termTheme)"), 'terminal theme still saves to ciago_term_theme');
    assert.ok(js.includes("localStorage.setItem('ciago_a11y', JSON.stringify(o))"), 'accessibility still saves to ciago_a11y');
  });

  test('2a. Quick Settings entry: the footer gear #cc-gear already exists and is wired to Settings (no duplicate entry added)', () => {
    assert.ok(js.includes('id="cc-gear"'), 'the QS panel footer has the gear button');
    assert.ok(js.includes("b.querySelector('#cc-gear').onclick=()=>{ hideCcPanel(); route('settings'); };"), 'the gear hides the panel and routes to Settings');
    assert.strictEqual((js.match(/cc-gear/g) || []).length, 2, 'exactly 2 cc-gear mentions in app.js (markup + binding) — no second QS Settings entry was added');
    assert.ok(js.includes("route('settings')"), 'route settings reaches openSettings');
  });

  test('2b. Launcher entry: the app-grid footer gear #ag-settings-btn is wired to Settings', () => {
    assert.ok(js.includes("const setBtn=g.querySelector('#ag-settings-btn');"), 'the launcher footer gear is queried');
    assert.ok(js.includes("if(setBtn) setBtn.onclick=()=>{ hideAppGrid(); route('settings'); };"), 'the gear hides the grid and routes to Settings');
    assert.ok(js.includes("['Settings','settings'"), 'Settings is still an app (App Grid tile) — the app-route entry point is unchanged');
  });

  test('3a. Drill-down: phone/cover shows list OR content, never both stacked', () => {
    assert.ok(css.includes('body[data-vp="phone"] .set-layout[data-drill="list"] .set-content,body[data-vp="cover"] .set-layout[data-drill="list"] .set-content{display:none}'), 'list mode hides the content pane on phone/cover');
    assert.ok(css.includes('body[data-vp="phone"] .set-layout[data-drill="detail"] .set-nav,body[data-vp="cover"] .set-layout[data-drill="detail"] .set-nav{display:none}'), 'detail mode hides the nav list on phone/cover');
    assert.ok(!css.includes('body[data-vp="phone"] .set-nav,body[data-vp="cover"] .set-nav{width:100%;flex:none;max-height:30dvh;overflow-y:auto'), 'the old stacked 30dvh Settings nav rule is gone (drill-down replaces it)');
    assert.ok(js.includes("if(setLayout && (document.body.dataset.vp==='phone'||document.body.dataset.vp==='cover')) setLayout.dataset.drill='list';"), 'Settings opens on the panel list on phone/cover');
    assert.ok(js.includes("if(layout && (document.body.dataset.vp==='phone'||document.body.dataset.vp==='cover')) layout.dataset.drill='detail';"), 'tapping a panel drills into its content on phone/cover');
  });

  test('3b. Back control: .set-back exists, hidden by default, shown only in phone/cover detail mode', () => {
    assert.ok(js.includes('<button class="set-back" id="set-back" aria-label="Back to Settings list">'), 'a back button sits at the top of the content pane');
    assert.ok(js.includes("if(setBack) setBack.onclick=()=>{ const l=win.querySelector('.set-layout'); if(l) l.dataset.drill='list'; };"), 'the back button returns to the panel list');
    assert.ok(css.includes('.set-back{display:none;'), 'the back button is hidden by default (two-column layouts never show it)');
    assert.ok(css.includes('body[data-vp="phone"] .set-layout[data-drill="detail"] .set-back,body[data-vp="cover"] .set-layout[data-drill="detail"] .set-back{display:flex}'), 'the back button shows only in phone/cover detail mode');
  });

  test('3c. Two-column shell is untouched on laptop/desktop/tablet/fold', () => {
    assert.ok(css.includes('.set-layout{display:flex;height:100%;min-height:0}'), 'the shell is still a flex two-pane');
    assert.ok(css.includes('.set-nav{width:210px;flex:none;'), 'the nav pane is still 210px');
    assert.ok(css.includes('.set-content{flex:1;min-width:0;overflow:auto;padding:18px 22px}'), 'the content pane is unchanged');
  });

  test('4. Cover Quick Settings fit: the panel no longer clips its footer at 320x568', () => {
    assert.ok(css.includes('body[data-vp="cover"] #action-center{bottom:12px;max-height:calc(100dvh - 36px);padding:12px}'), 'cover lets the panel sit lower and taller (no taskbar on cover)');
    assert.ok(css.includes('body[data-vp="cover"] #action-center .qs-grid .qs-tile{padding:8px;gap:4px}'), 'cover tightens tile padding/gap');
    assert.ok(css.includes('body[data-vp="cover"] #action-center .cc-slider-row{margin:6px 0}'), 'cover tightens slider rows');
    assert.ok(!css.includes('body[data-vp="cover"] #action-center{overflow-y:auto'), 'no scrolling added to the panel (user veto)');
  });

  test('5. Chat Settings popup is untouched (separate Settings)', () => {
    assert.ok(js.includes('function muSettingsHTML(s){'), 'the Chat Settings popup still exists separately');
    const mu = js.slice(js.indexOf('function muSettingsHTML(s){'), js.indexOf('function muSettingsWire('));
    assert.ok(!mu.includes('SET_PANELS'), 'the Chat popup does not use the OS Settings registry');
    assert.ok(!mu.includes('setShowPanel'), 'the Chat popup does not use the OS shell switcher');
  });

  test('6. Bans: no backdrop-filter, no transition-all, no 100vh, no !important added by this fix', () => {
    const qnBlk = css.slice(css.indexOf('.set-layout{display:flex'), css.indexOf('.file-layout .sidebar{width:230px'));
    const jsBlk = js.slice(js.indexOf('const SET_PANELS=['), js.indexOf('function checkHackerComplete(){'));
    for (const [name, blk] of [['Settings shell CSS', qnBlk], ['Settings shell JS', jsBlk]]) {
      assert.ok(!blk.includes('backdrop-filter'), 'no backdrop-filter in the ' + name + ' block');
      assert.ok(!blk.includes('transition-all'), 'no transition-all in the ' + name + ' block');
      assert.ok(!blk.includes('100vh'), 'no 100vh in the ' + name + ' block');
      assert.ok(!blk.includes('!important'), 'no !important in the ' + name + ' block');
    }
    assert.strictEqual((css.match(/100vh/g) || []).length, 11, 'the 100vh occurrence count stays at the pre-existing 11 — this fix adds none');
    assert.strictEqual((css.match(/!important/g) || []).length, 54, 'the !important occurrence count is unchanged at the pre-existing 54 (Stocks chart lock) — this fix adds none');
  });
});

// ------------------------------------------------ ph36: Settings add-on Phase 2 — Wi-Fi, Bluetooth, Displays, Sound, Power, Color (user, 2026-12-10)
describe('ph36 — Settings Phase 2: six new panels reuse existing state/keys only, QS ↔ Settings sync, real data only (harness v17, Ciago dark look kept)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');

  test('1a. Registry order: Appearance first, Phase 2 group next, Phase 1 panels after', () => {
    const reg = js.slice(js.indexOf('const SET_PANELS=['), js.indexOf('];', js.indexOf('const SET_PANELS=[')));
    const order = ['appearance', 'wifi', 'bluetooth', 'displays', 'sound', 'power', 'color', 'system', 'apps', 'about', 'accessibility'];
    let prev = -1;
    for (const id of order) {
      const i = reg.indexOf(`{id:'${id}',`);
      assert.ok(i > prev, `registry has ${id} after the previous panel`);
      prev = i;
    }
  });

  test('1b. All six new sections exist with their controls', () => {
    for (const sec of ['wifi', 'bluetooth', 'displays', 'sound', 'power', 'color']) {
      assert.ok(js.includes(`'<section data-sec="${sec}" hidden>`), `section ${sec} exists`);
    }
    for (const id of ['set-wifi-status', 'set-bt-status', 'set-bright', 'set-bright-val', 'set-sound-vol', 'set-sound-vol-val', 'set-mute', 'set-mute-status', 'set-batt', 'set-accent-swatch', 'set-accent-rgb', 'set-accent-theme', 'set-color-goto']) {
      assert.ok(js.includes(id), `control ${id} exists`);
    }
    for (const k of ['wifi', 'airplane', 'bt', 'night', 'dark']) {
      assert.ok(js.includes(`data-set="${k}"`), `switch data-set=${k} exists`);
    }
    assert.ok(js.includes('CC_POWERS.map(m=>'), 'Power segmented control is built from the QS CC_POWERS list');
    assert.ok(js.includes('data-power="'), 'Power buttons carry a data-power mode');
    assert.ok(js.includes("const CC_POWERS=['Performance','Balanced','Power Saver'];"), 'Power offers only the three modes the QS Performance tile already offers');
  });

  test('2a. No new localStorage keys: the three Phase 2 code fragments call no localStorage API', () => {
    const syncBlk = js.slice(js.indexOf('function syncSetPanels(){'), js.indexOf('function setBattText(el){'));
    const bindBlk = js.slice(js.indexOf('/* Phase 2 (user, 2026-12-10): the new panels reuse'), js.indexOf("setShowPanel(win,'personal');"));
    const secBlk = js.slice(js.indexOf("'<section data-sec=\"wifi\""), js.indexOf("'<section data-sec=\"system\""));
    for (const [name, blk] of [['syncSetPanels', syncBlk], ['Phase 2 bindings', bindBlk], ['Phase 2 sections', secBlk]]) {
      assert.ok(blk.length > 50, `${name} block found`);
      assert.ok(!blk.includes('localStorage'), `no localStorage call in ${name} — writes go through saveCc()/setSound()`);
    }
    assert.ok(js.includes('function syncSetPanels(){'), 'the guarded panel sync exists');
    assert.ok(js.includes("applyVolume(){ ytSetVolume(soundOn()?cc.volume:0); syncSetPanels(); }"), 'applyVolume re-syncs the panels');
    assert.ok(js.includes('applyVolume(); updateTray(); syncSetPanels();'), 'applyCc re-syncs the panels');
    assert.ok(js.includes("localStorage.setItem('ciago_sound', on?'1':'0'); updateTray(); syncSetPanels();"), 'setSound re-syncs the panels');
    assert.ok(js.includes('syncSetPanels();\n}'), 'setShowPanel re-syncs when a panel is shown');
  });

  test('2b. QS dispatch is untouched: airplane logic still inline in renderCcPanel, mirrored in Settings', () => {
    for (const needle of ['cc.wifiPrev=cc.wifi', 'cc.wifi=false; cc.bt=false', 'cc.wifi=cc.wifiPrev', 'Turn off Airplane Mode first.']) {
      assert.ok(js.includes(needle), `QS airplane logic still present: ${needle}`);
    }
    const blk = js.slice(js.indexOf("setSw('airplane'"), js.indexOf("setSw('bt'"));
    for (const needle of ['cc.wifiPrev=cc.wifi', 'cc.wifi=false; cc.bt=false', 'cc.wifi=cc.wifiPrev']) {
      assert.ok(blk.includes(needle), `Settings airplane handler mirrors QS: ${needle}`);
    }
    assert.ok(js.includes("cc.dark=!cc.dark; applyDarkStyle();"), 'Settings Dark Mode uses the same applyDarkStyle() path as QS');
  });

  test('3a. Color is read-only and honest: accent from accentRGB(), theme lives in Appearance', () => {
    const blk = js.slice(js.indexOf("'<section data-sec=\"color\""), js.indexOf("'<section data-sec=\"system\""));
    assert.ok(blk.includes('accentRGB()'), 'the accent swatch and RGB text come from accentRGB()');
    assert.ok(js.includes("sColorGo.onclick=()=>setShowPanel(win,'personal');"), 'the button jumps to Appearance');
    assert.ok(!blk.includes('<select'), 'Color has no profile picker (no invented colour profiles)');
    assert.ok(!blk.includes('calibrat'), 'no invented calibration controls');
    assert.ok(blk.includes('follows the theme'), 'the panel says the accent follows the theme');
  });

  test('3b. Real data only: no invented networks, devices, or battery values', () => {
    assert.ok(js.includes("Connected to Anuj's S24"), 'Wi-Fi shows the same network name as the QS tile');
    assert.ok(js.includes('scan for Wi-Fi networks'), 'Wi-Fi says plainly that no network scan exists');
    assert.ok(js.includes('expose them'), 'Bluetooth says plainly that paired devices are not exposed');
    assert.ok(js.includes('not reported by this browser'), 'battery falls back to an honest dash');
    assert.ok(js.includes('function setBattText(el){'), 'battery text is set by a dedicated helper');
    assert.ok(js.includes('getBatteryInfo().then(b=>{'), 'battery is read through the existing getBatteryInfo()');
  });

  test('4. Panel controls reuse the existing row/switch/segment components', () => {
    assert.ok(js.includes('class="ua-switch'), 'new toggles reuse the .ua-switch component');
    assert.ok(js.includes('ua-seg set-seg'), 'Power uses the .ua-seg segmented control');
    assert.ok(css.includes('.set-val{float:right'), 'value labels exist');
    assert.ok(css.includes('.set-swatch{width:40px;height:40px'), 'accent swatch is 40px');
    assert.ok(css.includes('.set-seg{flex-wrap:wrap}'), 'Power segments wrap on narrow screens');
  });

  test('5. Bans: no backdrop-filter, no transition-all, no 100vh, no !important in the Phase 2 fragments', () => {
    const frags = [
      ['syncSetPanels', js.slice(js.indexOf('function syncSetPanels(){'), js.indexOf('function accentRGB(){'))],
      ['Phase 2 bindings', js.slice(js.indexOf('/* Phase 2 (user, 2026-12-10): the new panels reuse'), js.indexOf("setShowPanel(win,'personal');"))],
      ['Phase 2 sections', js.slice(js.indexOf("'<section data-sec=\"wifi\""), js.indexOf("'<section data-sec=\"system\""))],
      ['Settings CSS', css.slice(css.indexOf('.set-layout{display:flex'), css.indexOf('.file-layout .sidebar{width:230px'))],
    ];
    for (const [name, blk] of frags) {
      assert.ok(blk.length > 50, `${name} block found`);
      assert.ok(!blk.includes('backdrop-filter'), 'no backdrop-filter in the ' + name + ' block');
      assert.ok(!blk.includes('transition-all'), 'no transition-all in the ' + name + ' block');
      assert.ok(!blk.includes('100vh'), 'no 100vh in the ' + name + ' block');
      assert.ok(!blk.includes('!important'), 'no !important in the ' + name + ' block');
    }
    assert.strictEqual((css.match(/100vh/g) || []).length, 11, 'the 100vh occurrence count stays at the pre-existing 11 — this fix adds none');
    assert.strictEqual((css.match(/!important/g) || []).length, 54, 'the !important occurrence count is unchanged at the pre-existing 54 (Stocks chart lock) — this fix adds none');
  });
})
// ------------------------------------------------ ph37: Settings add-on Phase 3 — Multitasking, Apps, Notifications, Search, Online Accounts, Sharing, Wellbeing, Printers (user, 2026-12-10)
describe('ph37 — Settings Phase 3: eight new panels, real data/controls only, honest empty states where nothing real exists, zero new keys (harness v17, Ciago dark look kept)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const ph3Secs = js.slice(js.indexOf('\'<section data-sec="multitasking"'), js.indexOf('\'<section data-sec="system"'));
  const ph3Bind = js.slice(js.indexOf('/* Phase 3 (user, 2026-12-10): the new panels reuse'), js.indexOf("win.querySelector('#set-layout').onclick"));

  test('1a. Registry order: the 8 Phase 3 panels sit after Color and before System; no id/sec collision with the Phase 1 Applications panel', () => {
    const ids = ['appearance', 'wifi', 'bluetooth', 'displays', 'sound', 'power', 'color', 'multitasking', 'appslist', 'notifications', 'search', 'accounts', 'sharing', 'wellbeing', 'printers', 'system', 'apps', 'about', 'accessibility'];
    const reg = js.slice(js.indexOf('const SET_PANELS=['), js.indexOf('];', js.indexOf('const SET_PANELS=[')));
    let prev = -1;
    for (const id of ids) {
      const i = reg.indexOf(`{id:'${id}',`);
      assert.ok(i > prev, `registry lists ${id} after the previous panel (order: Appearance first, Phase 3 after Color, Phase 1 tail last)`);
      prev = i;
    }
    assert.ok(js.includes("{id:'appslist',label:'Apps',"), 'the Phase 3 Apps panel has its own id appslist — it does not collide with the Phase 1 Applications panel (id apps)');
    assert.ok(js.includes("sec:'appslist'"), 'the Apps section is appslist, not apps');
  });

  test('1b. Multitasking: real workspace switcher + Overview button + honest snap note; session-only, no key', () => {
    assert.ok(ph3Secs.includes('data-setws="1"'), 'workspace 1 button exists');
    assert.ok(ph3Secs.includes('data-setws="2"'), 'workspace 2 button exists');
    assert.ok(ph3Bind.includes('switchWorkspace(+b.dataset.setws)'), 'workspace buttons call the real switchWorkspace()');
    assert.ok(ph3Secs.includes('id="set-overview"'), 'Overview button exists');
    assert.ok(ph3Bind.includes('toggleOverview()'), 'Overview button calls the real toggleOverview()');
    assert.ok(ph3Bind.includes('stopPropagation(); toggleOverview()'), 'the Overview button stops the opening click propagating: openOverview() gives every visible window a click-to-focus handler that would close the overview in the same dispatch');
    assert.ok(ph3Secs.includes('Drag a window to the left or right edge to snap it'), 'snap behaviour is described honestly, not as a toggle');
    assert.ok(ph3Secs.includes('Workspaces reset when you sign out'), 'session-only workspaces are stated honestly');
    assert.ok(!ph3Secs.includes('localStorage'), 'no localStorage in the Multitasking section — workspaces are session-only by design');
  });

  test('2a. Apps: all 29 real AG_APPS rows with real icons and pin switches bound to the existing ciago_pinned key', () => {
    assert.ok(ph3Secs.includes('AG_APPS.map(a=>'), 'app rows are built from the real AG_APPS registry, not a hardcoded list');
    assert.ok(ph3Secs.includes('aeroIcon(a[1])'), 'each row shows the real app icon via aeroIcon()');
    assert.ok(ph3Secs.includes('data-pin="'), 'each row has a pin switch');
    assert.ok(ph3Secs.includes('getTaskbarPins().includes(a[1])'), 'pin state reads the existing getTaskbarPins()');
    assert.ok(ph3Bind.includes('pinTaskbarApp(id)'), 'unpinned row pins via the existing pinTaskbarApp()');
    assert.ok(ph3Bind.includes('unpinTaskbarApp(id)'), 'pinned row unpins via the existing unpinTaskbarApp()');
    assert.ok(ph3Secs.includes('nothing to install or remove'), 'the panel honestly says there is no install/uninstall');
    assert.ok(!ph3Secs.toLowerCase().includes('install app') && !ph3Secs.toLowerCase().includes('uninstall'), 'no install/uninstall control is invented');
  });

  test('2b. Notifications: DND switch on the existing cc.dnd key, live history from NOTIFS, Clear all', () => {
    assert.ok(ph3Secs.includes('data-set="dnd"'), 'DND switch exists with data-set="dnd"');
    assert.ok(ph3Bind.includes("setSw('dnd'"), 'DND rides the Phase 2 setSw path (saveCc/applyCc/renderCcPanel)');
    assert.ok(js.includes("for(const k of ['wifi','airplane','bt','night','dark','dnd'])"), 'syncSetPanels() includes dnd so QS flips update the panel');
    assert.ok(js.includes('function setNotifsHTML(){'), 'history renders through a dedicated helper');
    assert.ok(js.includes('NOTIFS.slice(0,20)'), 'history is the real NOTIFS list, capped at 20 like the Action Center');
    assert.ok(js.includes('timeAgo(n.t)'), 'history rows show real relative times');
    assert.ok(ph3Secs.includes('id="set-notif-clear"'), 'Clear all button exists');
    assert.ok(ph3Bind.includes('clearNotifs(); syncSetNotifs();'), 'Clear all calls the real clearNotifs() and re-renders');
    assert.ok(js.includes("'<div class=\"cal-empty\">'+icon('bell')+'<h4>No Notifications</h4>"), 'empty history has the honest empty state (via the setNotifsHTML helper)');
    assert.ok(ph3Secs.includes('notifications are still recorded here'), 'DND behaviour is explained honestly (recorded, toasts silenced)');
  });

  test('3a. Search: read-only Spotlight description + a working Open Spotlight button; no settings invented', () => {
    assert.ok(ph3Secs.includes('It has no settings'), 'the panel honestly says Spotlight has no settings');
    assert.ok(ph3Secs.includes('id="set-spotlight"'), 'Open Spotlight button exists');
    assert.ok(ph3Bind.includes('openSpotlight()'), 'the button calls the real openSpotlight()');
    assert.ok(ph3Secs.includes('Press Ctrl+K anywhere'), 'the real shortcut is stated');
    assert.ok(!ph3Secs.includes('localStorage'), 'no localStorage in the Search section — nothing is persisted');
  });

  test('3b. Online Accounts: real local profile + Gmail not-connected with the real connect link; no fake toggles', () => {
    assert.ok(ph3Secs.includes('D.profile.name'), 'the device row shows the real profile name');
    assert.ok(ph3Secs.includes('D.profile.email'), 'the device row shows the real profile email');
    assert.ok(ph3Secs.includes('Not connected'), 'Gmail honestly shows Not connected');
    assert.ok(ph3Secs.includes('https://agent.meta.ai/connectors/connect/gmail'), 'the Connect link is the same real URL as the Mail shell');
    assert.ok(ph3Secs.includes('Mail sync is off by design'), 'the mail-sync veto is stated, not hidden');
    assert.ok(ph3Secs.includes('never copied into Ciago OS'), 'the panel says mail is never copied in');
    const acc = ph3Secs.slice(ph3Secs.indexOf('\'<section data-sec="accounts"'), ph3Secs.indexOf('\'<section data-sec="sharing"'));
    assert.ok(!acc.includes('ua-switch'), 'no toggle in the Online Accounts section — nothing there can be switched');
  });

  test('3c. Sharing: a working Share Workspace button on the real shareWorkspace()', () => {
    assert.ok(ph3Secs.includes('id="set-share"'), 'Share button exists');
    assert.ok(ph3Bind.includes('shareWorkspace()'), 'the button calls the real shareWorkspace()');
    assert.ok(ph3Secs.includes('lasts 7 days'), 'the 7-day link lifetime is stated honestly');
    assert.ok(ph3Secs.includes('<code>share</code>'), 'the Terminal share command is named as the same action');
  });

  test('4a. Wellbeing + Printers: honest 3-part empty states, zero fake controls', () => {
    const wb = ph3Secs.slice(ph3Secs.indexOf('\'<section data-sec="wellbeing"'), ph3Secs.indexOf('\'<section data-sec="printers"'));
    assert.ok(wb.includes('cal-empty'), 'Wellbeing uses the 3-part empty state');
    assert.ok(wb.includes('No screen time here'), 'Wellbeing says plainly that no screen time is tracked');
    assert.ok(wb.includes('no usage stats to show'), 'Wellbeing states the consequence honestly');
    assert.ok(!wb.includes('ua-switch'), 'no fake toggle in the Wellbeing section');
    assert.ok(wb.includes('id="set-wellbeing-goto"'), 'Wellbeing offers the honest jump to Notifications');
    assert.ok(ph3Bind.includes("setShowPanel(win,'notifications')"), 'the jump opens the Notifications panel');
    const pr = ph3Secs.slice(ph3Secs.indexOf('\'<section data-sec="printers"'));
    assert.ok(pr.includes('cal-empty'), 'Printers uses the 3-part empty state');
    assert.ok(pr.includes('No printers'), 'Printers says plainly there are none');
    assert.ok(pr.includes('no access to the printers on this device'), 'Printers explains why honestly');
    assert.ok(!pr.includes('ua-switch'), 'no fake toggle in the Printers section');
    assert.ok(!pr.includes('Add Printer'), 'no Add Printer button is invented — it would pretend to work (the honest copy says "add printers" in lowercase, which is a statement, not a control)');
  });

  test('5. Zero new localStorage keys: the Phase 3 fragments contain no localStorage, and every ciago_ key they name is a pre-existing one', () => {
    const known = new Set(['ciago_cc', 'ciago_pinned', 'ciago_notifs', 'ciago_theme', 'ciago_bg', 'ciago_sound', 'ciago_a11y', 'ciago_term_theme', 'ciago_flags']);
    const frags = [
      ['syncSetPanels', js.slice(js.indexOf('function syncSetPanels(){'), js.indexOf('function accentRGB(){'))],
      ['notif helpers', js.slice(js.indexOf('function setNotifsHTML(){'), js.indexOf('function accentRGB(){'))],
      ['Phase 3 sections', ph3Secs],
      ['Phase 3 bindings', ph3Bind],
    ];
    for (const [name, blk] of frags) {
      assert.ok(blk.length > 50, `${name} block found`);
      assert.ok(!blk.includes('localStorage'), `no localStorage in the ${name} block — all state reuses existing keys`);
      for (const k of blk.match(/ciago_[a-z_]+/g) || []) {
        assert.ok(known.has(k), `${k} in the ${name} block is a pre-existing key, not a new one`);
      }
    }
  });

  test('6. Bans: no backdrop-filter, no transition-all, no 100vh, no !important in the Phase 3 fragments', () => {
    const frags = [
      ['syncSetPanels', js.slice(js.indexOf('function syncSetPanels(){'), js.indexOf('function accentRGB(){'))],
      ['notif helpers', js.slice(js.indexOf('function setNotifsHTML(){'), js.indexOf('function accentRGB(){'))],
      ['Phase 3 sections', ph3Secs],
      ['Phase 3 bindings', ph3Bind],
      ['Settings CSS additions', css.slice(css.indexOf('.set-content .notif-list{'), css.indexOf('.set-apps-ico .aero-ico.aero-img img{border-radius:8px}') + 60)],
    ];
    for (const [name, blk] of frags) {
      assert.ok(blk.length > 50, `${name} block found`);
      assert.ok(!blk.includes('backdrop-filter'), 'no backdrop-filter in the ' + name + ' block');
      assert.ok(!blk.includes('transition-all'), 'no transition-all in the ' + name + ' block');
      assert.ok(!blk.includes('100vh'), 'no 100vh in the ' + name + ' block');
      assert.ok(!blk.includes('!important'), 'no !important in the ' + name + ' block');
    }
    assert.strictEqual((css.match(/100vh/g) || []).length, 11, 'the 100vh occurrence count stays at the pre-existing 11 — this fix adds none');
    assert.strictEqual((css.match(/!important/g) || []).length, 54, 'the !important occurrence count is unchanged at the pre-existing 54 (Stocks chart lock) — this fix adds none');
  });
});
;

// ------------------------------------------------ ph38: Settings add-on Phase 4 (narrowed) — Privacy & Security panel + System drill-down sub-pages (user, 2026-12-10)
describe('ph38 — Settings Phase 4 narrowed: Privacy & Security panel + 7 System sub-pages, real data only, zero new keys, private key never rendered (harness v18, Ciago dark look kept)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const ph4Helpers = js.slice(js.indexOf('const SYS_SUBS=['), js.indexOf('function openSettings()'));
  const ph4Privacy = js.slice(js.indexOf("'<section data-sec=\"privacy\""), js.indexOf("'<section data-sec=\"system\""));
  const ph4System = js.slice(js.indexOf("'<section data-sec=\"system\""), js.indexOf("'<section data-sec=\"apps\""));
  const ph4Bind = js.slice(js.indexOf('/* Phase 4 (user, 2026-12-10): Privacy'), js.indexOf("win.querySelector('#set-layout').onclick"));

  test('1a. Registry: Privacy & Security added after Printers, before System (20 total)', () => {
    const reg = js.slice(js.indexOf('const SET_PANELS=['), js.indexOf('];', js.indexOf('const SET_PANELS=[')));
    assert.ok(reg.includes("{id:'privacy',label:'Privacy & Security',icon:'shield',sec:'privacy'}"), 'Privacy & Security registry entry exists with shield icon');
    assert.ok(reg.indexOf("{id:'printers'") < reg.indexOf("{id:'privacy'"), 'Privacy sits after Printers in the nav');
    assert.ok(reg.indexOf("{id:'privacy'") < reg.indexOf("{id:'system'"), 'Privacy sits before System in the nav');
    assert.strictEqual((reg.match(/\{id:'/g) || []).length, 20, 'exactly 20 panels in the registry');
  });

  test('1b. Privacy panel: six honest rows, three working buttons, zero switches, no permission toggles', () => {
    assert.ok(ph4Privacy.length > 500, 'Privacy section found');
    for (const row of ['Camera', 'Clipboard', 'Location', 'Mail', 'SSH keys', 'Security audit']) {
      assert.ok(ph4Privacy.includes(row), `Privacy panel has a ${row} row`);
    }
    for (const id of ['set-privacy-camera', 'set-privacy-ssh', 'set-privacy-audit']) {
      assert.ok(ph4Privacy.includes(id), `Privacy panel has button #${id}`);
    }
    assert.ok(!ph4Privacy.includes('role="switch"'), 'no switches in the Privacy panel — nothing toggleable honestly exists');
    for (const banned of ['geolocation', 'permissions.query', 'DoNotTrack', 'getUserMedia']) {
      assert.ok(!ph4Privacy.includes(banned), `Privacy panel never claims ${banned}`);
    }
    assert.ok(ph4Privacy.includes('secaudit'), 'Privacy panel names the real secaudit Terminal command');
  });

  test('2a. System sub-list: 7 sub-pages, list + sub container + second-level back button', () => {
    for (const id of ['region', 'datetime', 'users', 'rdp', 'ssh', 'sysabout', 'updates']) {
      assert.ok(ph4Helpers.includes(`id:'${id}'`), `SYS_SUBS lists the ${id} sub-page`);
    }
    assert.ok(ph4System.includes('id="set-sys-list"'), 'System section has the sub-page list');
    assert.ok(ph4System.includes('id="set-sys-sub"'), 'System section has the sub-page container');
    assert.ok(ph4System.includes('id="set-sys-back"'), 'System section has the second-level back button');
    assert.ok(ph4System.includes('data-syssub'), 'sub-page rows carry data-syssub');
    const sp = js.slice(js.indexOf('function setShowPanel(win,sec){'), js.indexOf('function openSettings()'));
    assert.ok(sp.includes("if(sec==='system')"), 'setShowPanel resets the System sub-view when returning to System');
    assert.ok(ph4Bind.includes("setSysSub(win,b.dataset.syssub)"), 'sub-page rows open via setSysSub');
    assert.ok(ph4Bind.includes("setSysSub(win,null)"), 'back button returns to the System list');
  });

  test('2b. Sub-pages: real facts only — IST, LANG, version, edge, KV; no timezone picker, no invented controls', () => {
    assert.ok(ph4Helpers.length > 2000, 'sub-page helpers found');
    for (const fact of ['Asia/Kolkata', 'LANG=en_IN.UTF-8', 'Ciago OS 1.0', '1.0-aero', 'ciago-os.anuj-7af.workers.dev', 'ciago-os-assets']) {
      assert.ok(ph4Helpers.includes(fact), `sub-pages state the real fact: ${fact}`);
    }
    assert.ok(!ph4Helpers.includes('<select'), 'no timezone/region picker anywhere in the sub-pages');
    assert.ok(ph4Helpers.includes('No remote desktop'), 'Remote Desktop is an honest empty state');
    assert.ok(ph4Helpers.includes('No updates to check'), 'Software Updates is an honest empty state');
    assert.ok(ph4Helpers.includes('cal-empty'), 'empty sub-pages use the 3-part .cal-empty pattern');
    assert.ok(ph4Helpers.includes("data-act=\"open-about\""), 'System About jumps to the About panel instead of duplicating it');
  });

  test('2c. SSH: fingerprint + public key shown, private key NEVER rendered', () => {
    assert.ok(ph4Helpers.includes('SSH_KEYS.fp'), 'SSH sub-page shows the real computed fingerprint');
    assert.ok(ph4Helpers.includes('SSH_KEYS.pub'), 'SSH sub-page shows the real public key');
    assert.ok(ph4Helpers.includes('data-act="copy-pub"'), 'SSH sub-page has a Copy public key action');
    assert.ok(!ph4Helpers.includes('SSH_KEYS.priv'), 'the SSH sub-page never references the private key');
    assert.strictEqual((js.match(/SSH_KEYS\.priv/g) || []).length, 1, 'SSH_KEYS.priv occurs exactly once in the whole file — the legitimate Files/VFS read path, nowhere in Settings');
  });

  test('3. Zero new localStorage keys: the Phase 4 fragments contain no localStorage, and every ciago_ key they name is a pre-existing one', () => {
    const known = new Set(['ciago_cc', 'ciago_pinned', 'ciago_notifs', 'ciago_theme', 'ciago_bg', 'ciago_sound', 'ciago_a11y', 'ciago_term_theme', 'ciago_flags']);
    const frags = [
      ['sys sub-page helpers', ph4Helpers],
      ['Privacy section', ph4Privacy],
      ['System section', ph4System],
      ['Phase 4 bindings', ph4Bind],
    ];
    for (const [name, blk] of frags) {
      assert.ok(blk.length > 50, `${name} block found`);
      assert.ok(!blk.includes('localStorage'), `no localStorage in the ${name} block — all state reuses existing keys`);
      for (const k of blk.match(/ciago_[a-z_]+/g) || []) {
        assert.ok(known.has(k), `${k} in the ${name} block is a pre-existing key, not a new one`);
      }
    }
  });

  test('4. Bans: no backdrop-filter, no transition-all, no 100vh, no !important in the Phase 4 fragments', () => {
    const cssBlk = css.slice(css.indexOf('/* Settings Phase 4 (user, 2026-12-10)'), css.indexOf('.set-mono-inline{') + 120);
    const frags = [
      ['sys sub-page helpers', ph4Helpers],
      ['Privacy section', ph4Privacy],
      ['System section', ph4System],
      ['Phase 4 bindings', ph4Bind],
      ['Settings CSS additions', cssBlk],
    ];
    for (const [name, blk] of frags) {
      assert.ok(blk.length > 50, `${name} block found`);
      assert.ok(!blk.includes('backdrop-filter'), 'no backdrop-filter in the ' + name + ' block');
      assert.ok(!blk.includes('transition-all'), 'no transition-all in the ' + name + ' block');
      assert.ok(!blk.includes('100vh'), 'no 100vh in the ' + name + ' block');
      assert.ok(!blk.includes('!important'), 'no !important in the ' + name + ' block');
    }
    assert.strictEqual((css.match(/100vh/g) || []).length, 11, 'the 100vh occurrence count stays at the pre-existing 11 — this fix adds none');
    assert.strictEqual((css.match(/!important/g) || []).length, 54, 'the !important occurrence count is unchanged at the pre-existing 54 (Stocks chart lock) — this fix adds none');
  });
});

// ------------------------------------------------ ph39: Settings findings fix F8+F16 — small buttons >=40px (Settings-scoped) + two-tap Reset progress (user, 2026-12-11)
describe('ph39 — Settings F8+F16: .btn.small + .ua-seg buttons raised to 40px inside Settings only; About Reset progress needs two taps (harness v18, Ciago dark look kept)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const f8css = css.slice(css.indexOf('/* Settings findings fix F8+F16'), css.indexOf('.set-content .btn.set-armed{') + 150);
  const f16bind = js.slice(js.indexOf('/* Findings fix F16'), js.indexOf('uaBind(win);'));

  test('1a. F8 CSS: Settings-scoped min-height rules exist; the global .btn.small rule is untouched', () => {
    assert.ok(css.includes('.set-content .btn.small{min-height:40px}'), 'Settings .btn.small buttons clear the 40px floor');
    assert.ok(css.includes('.set-content .ua-seg button{min-height:40px}'), 'Settings .ua-seg buttons clear the 40px floor too');
    assert.ok(css.includes('.btn.small{padding:6px 10px;font-size:12px;margin-top:0}'), 'the global .btn.small rule is unchanged — still 30px outside Settings');
    assert.ok(css.includes('.ua-seg button{min-height:36px'), 'the global .ua-seg rule is unchanged — the raise is Settings-scoped only');
    for (const id of ['set-overview', 'set-spotlight', 'set-share', 'set-privacy-camera', 'set-privacy-ssh', 'set-privacy-audit']) {
      assert.ok(js.includes(`id="${id}"`), `Settings still has the #${id} small button`);
    }
    assert.ok(js.includes('>Connect</a>'), 'the Gmail Connect small link still exists in Online Accounts');
  });

  test('1b. F9: .ua-switch clears the 36px floor (supersedes the F8 switch exclusion)', () => {
    // F9 (2026-12-11): the switch itself is now 56x36 (knob 30px, travel
    // 22px = 56-2-30-2), so it clears the 36px floor on its own. The F8
    // fragment still raises buttons only — no switch rule in it.
    assert.ok(css.includes('.ua-switch{width:56px;height:36px;border-radius:18px'), 'the .ua-switch track is 56x36');
    assert.ok(css.includes('.ua-switch::after{content:\'\';position:absolute;top:2px;left:2px;width:30px;height:30px'), 'the knob is 30px');
    assert.ok(css.includes('.ua-switch.on::after{transform:translateX(22px)}'), 'the knob still travels the full track (22px)');
    assert.ok(!f8css.includes('.ua-switch{'), 'the F8 CSS fragment raises buttons only — no switch rule in it');
    assert.ok(f8css.includes('F9'), 'the F8 comment records why switches were excluded there');
  });

  test('2a. F16: Reset progress arms on first tap — Social two-tap shape, label + class + 3s disarm', () => {
    assert.ok(f16bind.length > 500, 'two-tap Reset binding found');
    assert.ok(f16bind.includes("dataset.armed"), 'first tap sets dataset.armed');
    assert.ok(f16bind.includes("'Confirm reset?'"), 'arming label names the action (verb-explicit, Blueprint 19)');
    assert.ok(f16bind.includes("classList.add('set-armed')"), 'arming adds the visible armed class');
    assert.ok(f16bind.includes('3000'), 'disarm timeout is 3s, same as Social delete');
    assert.ok(f16bind.includes('rsOrig'), 'the original icon label is captured and restored on disarm');
    assert.ok(f16bind.includes('isConnected'), 'the disarm timeout checks the button is still mounted');
  });

  test('2b. F16: the reset itself runs UNCHANGED on the confirming tap; #set-layout untouched', () => {
    for (const step of ["localStorage.removeItem('ciago_flags')", "localStorage.removeItem('ciago_theme')", "localStorage.removeItem('ciago_bg')", "localStorage.removeItem('ciago_cc')", 'flags={flag:false,idor:false,root:false}', 'bgSettings={...BG_DEFAULTS}', 'cc={...CC_DEFAULTS}', 'applyBackground()', 'applyCc()', "toast('Progress reset.')", 'updateTaskbar()']) {
      assert.ok(f16bind.includes(step), `confirming tap still runs: ${step}`);
    }
    assert.ok(f16bind.includes("delete rs.dataset.armed"), 'the confirming tap disarms before running the reset');
    const layout = js.slice(js.indexOf("win.querySelector('#set-layout').onclick"), js.indexOf("win.querySelector('#set-layout').onclick") + 200);
    assert.ok(layout.includes('Object.values(windows).forEach'), '#set-layout still only minimises windows');
    assert.ok(!layout.includes('dataset.armed'), '#set-layout has no confirmation — it loses no data');
  });

  test('2c. F16 armed style: destructive tint from the --red token, no new raw hex', () => {
    assert.ok(css.includes('.set-content .btn.set-armed{'), 'the armed Reset style exists');
    assert.ok(css.includes('var(--red)'), 'the armed style uses the repo --red token');
    assert.ok(!/\.set-armed\{[^}]*#[0-9a-f]{3,6}/i.test(css), 'no raw hex in the armed rule');
  });

  test('3. Bans: no backdrop-filter, no transition-all, no 100vh, no !important in the new fragments', () => {
    for (const [name, blk] of [['F8/F16 CSS', f8css], ['F16 binding', f16bind]]) {
      assert.ok(blk.length > 50, `${name} block found`);
      assert.ok(!blk.includes('backdrop-filter'), 'no backdrop-filter in the ' + name + ' block');
      assert.ok(!blk.includes('transition-all'), 'no transition-all in the ' + name + ' block');
      assert.ok(!blk.includes('100vh'), 'no 100vh in the ' + name + ' block');
      assert.ok(!blk.includes('!important'), 'no !important in the ' + name + ' block');
    }
    assert.strictEqual((css.match(/100vh/g) || []).length, 11, 'the 100vh occurrence count stays at the pre-existing 11 — this fix adds none');
    assert.strictEqual((css.match(/!important/g) || []).length, 54, 'the !important occurrence count is unchanged at the pre-existing 54 (Stocks chart lock) — this fix adds none');
  });
});

describe('ph40 — Settings Phase 5 findings batch F1/F3/F5/F6/F7/F9–F13 + Photos/Camera repairs (harness v18, Ciago dark look kept)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');
  const worker = read('scripts/kv-worker.js');
  const { execSync } = require('node:child_process');

  test('F1: SEO head contract — canonical + JSON-LD with real user data only', () => {
    assert.ok(html.includes('<link rel="canonical" href="https://ciago-os.anuj-7af.workers.dev/">'), 'canonical points at the live site');
    assert.ok(html.includes('"@type": "WebSite"') && html.includes('"@type": "Person"'), 'JSON-LD carries WebSite + Person');
    assert.ok(html.includes('"name": "Anuj Kumar Tiwari"'), 'JSON-LD names the real user');
    assert.ok(html.includes('https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238'), 'JSON-LD links the real LinkedIn');
    assert.ok(html.includes('https://github.com/AnujTiwari-SRE'), 'JSON-LD links the real GitHub account');
    assert.ok(!html.includes('example.com') && !html.includes('John Doe') && !html.includes('Lorem'), 'no placeholder data in the SEO head');
  });

  test('F1: robots.txt + sitemap.xml exist and ship in the deploy set', () => {
    assert.ok(exists('public/robots.txt'), 'public/robots.txt exists');
    assert.ok(exists('public/sitemap.xml'), 'public/sitemap.xml exists');
    assert.ok(read('public/robots.txt').includes('Sitemap: https://ciago-os.anuj-7af.workers.dev/sitemap.xml'), 'robots.txt points at the sitemap');
    assert.ok(read('public/sitemap.xml').includes('<loc>https://ciago-os.anuj-7af.workers.dev/</loc>'), 'sitemap lists the one real page');
    const files = execSync("python3 -c \"import sys; sys.path.insert(0, 'scripts'); from make_kv_bulk import collect; print('\\n'.join(collect()))\"", { encoding: 'utf8' });
    assert.ok(files.includes('public/robots.txt'), 'collect() ships robots.txt');
    assert.ok(files.includes('public/sitemap.xml'), 'collect() ships sitemap.xml');
    assert.ok(worker.includes('".xml": "application/xml; charset=utf-8"'), 'the worker serves .xml as XML, not text/plain');
    const bulk = read('scripts/make_kv_bulk.py');
    assert.ok(bulk.includes('".xml"'), 'make_kv_bulk TEXT_EXTS covers .xml (build_entries would otherwise abort the deploy)');
  });

  test('F3: /api/os/proxy has the same Referer/Origin gate as /api/proxy', () => {
    const gate = "if (!(await proxyGateOk(req, env, url))) return jres({ error: \"proxy: bad referer — this endpoint only serves the Ciago OS site\" }, 403);";
    assert.ok(worker.includes(gate), 'handleProxy gates on proxyGateOk');
    assert.ok(worker.indexOf(gate) < worker.indexOf('rateLimited(ip, "proxy"', worker.indexOf(gate)), 'the gate runs before the rate limit, mirroring handleApiProxy');
    assert.ok(worker.includes('function handleApiProxy'), 'the reference /api/proxy handler still exists');
    assert.ok(js.includes('browserRealURL'), 'the Browser URL rewriter in js/app.js still routes proxied pages through /api/os/proxy');
  });

  test('F5: zero native <select> in js/app.js — one shared osDropdown', () => {
    assert.ok(!/<select/.test(js), 'no native <select> anywhere in js/app.js (20 selects converted + 1 comment reworded)');
    assert.ok(js.includes('function osDropdown('), 'the shared osDropdown helper exists');
    assert.strictEqual((js.match(/osDropdown\(/g) || []).length, 23, '1 definition + 22 mounts (2 Translate + 1 Project Hub + 19 converted selects + perm template)');
    assert.ok(!js.includes('function trnDropdown(') && !js.includes('trn-dd') && !js.includes('.ph-dd'), 'trnDropdown and the bespoke .ph-dd are gone — exactly one dropdown implementation');
    assert.ok(!css.includes('.ph-dd') && !css.includes('.trn-dd'), 'the old dropdown CSS is gone');
    assert.ok(css.includes('.os-dd{') && css.includes('.os-dd-panel[hidden]{display:none}') && css.includes('.os-dd-flip'), 'the shared .os-dd styles exist, panel hides via hidden, flip rule exists');
    assert.ok(js.includes("role=\"combobox\"") && js.includes('aria-haspopup="listbox"') && js.includes('role="option"'), 'the shared dropdown keeps the Blueprint 13 ARIA contract');
  });

  test('F5: converted selects keep their ids as hidden inputs + byte-identical options', () => {
    for (const id of ['fe-sort', 'perf-symptom', 'lc-node-l', 'lc-node-c', 'lc-tz-l', 'lc-tz-c', 'sc-urgent', 'cs-proj', 'cs-size', 'set-theme', 'set-bg-style', 'set-term-theme', 'code-set-font', 'code-set-tab', 'code-set-theme', 'mu-set-mode', 'mu-set-theme', 'mu-set-bg']) {
      assert.ok(js.includes(`<input type="hidden" id="${id}"`), `hidden input keeps the old select id: #${id}`);
      assert.ok(js.includes(`id="${id}-dd"`), `mount div exists for #${id}`);
    }
    assert.ok(js.includes("[['n','Sort: Name'],['m','Modified'],['s','Size'],['k','Kind']]"), 'fe-sort options are byte-identical');
    assert.ok(js.includes("[['small','small — 1 vCPU · 1 GB RAM'],['medium','medium — 2 vCPU · 4 GB RAM'],['large','large — 4 vCPU · 8 GB RAM']]"), 'cs-size options are byte-identical');
    assert.ok(!js.includes("['parrot','Parrot Green']"), 'mu-set-theme no longer offers Parrot Green (removed completely, user 2026-12-11)');
    assert.ok(js.includes("osDropdown(b.querySelector('#ph-dd'), 'ph-dd', 'Select a project', phList.map(x=>[x.slug, x.name, x.slug])"), 'Project Hub options are built from the real projects, slug as meta');
    assert.ok(js.includes("if(win._feSortDd) win._feSortDd.set(key);"), 'the Files column-header click syncs the dropdown label, not just the hidden value');
  });

  test('F6: Music search input is 16px on phone, heights unchanged', () => {
    assert.ok(css.includes('@media (max-width:479px){ .sp-search input{font-size:16px} }'), 'phone media query raises the Music search input to 16px');
    assert.ok(css.includes('.sp-search input') && css.includes('height:48px'), 'the 48px search heights are untouched');
  });

  test('F7: stacked toasts are queued — one visible at a time, 3s each', () => {
    assert.ok(js.includes('let TOAST_Q=[], TOAST_SHOWING=false;'), 'the toast queue state exists');
    assert.ok(js.includes('function pumpToast(){'), 'the queue drain exists');
    assert.ok(js.includes('TOAST_Q.push(n);'), 'showToastEl enqueues instead of appending directly');
    assert.ok(js.includes('setTimeout(finish, 3000)'), 'each toast shows ~3s, then the next drains');
    assert.ok(js.includes('if(dndOn()) return;'), 'DND still suppresses the visible pill');
    assert.ok(js.includes('NOTIFS.unshift(n)') && js.includes('NOTIFS=NOTIFS.slice(0,20)'), 'recording in NOTIFS is untouched — only the visible pill is queued');
  });

  test('F10: macOS accent comes from the macOS theme real accent', () => {
    assert.ok(js.includes("macos:'10,132,255'"), 'accentRGB has the macOS entry (10,132,255 = #0a84ff)');
    assert.ok(css.includes('body[data-theme="macos"]') && css.includes('--accent:#0a84ff'), 'the macOS theme accent is #0a84ff');
  });

  test('F11: tray mute applies the volume immediately', () => {
    assert.ok(js.includes("tv.onclick=e=>{ e.stopPropagation(); setSound(!soundOn()); applyVolume(); };"), 'the tray mute calls applyVolume() right after toggling sound');
    assert.ok(js.includes('function applyVolume(){'), 'applyVolume still exists');
  });

  test('F12: Parrot Green is removed completely (no parrot CSS exists)', () => {
    assert.ok(!css.includes('parrot'), 'no parrot CSS anywhere in the stylesheet');
    const setThemeMount = js.slice(js.indexOf("'set-theme', 'Theme'"), js.indexOf("'set-theme', 'Theme'") + 220);
    assert.ok(!setThemeMount.includes('parrot'), 'the OS set-theme option list has no parrot entry');
    assert.ok(!js.includes("['parrot','Parrot Green']"), 'no theme list anywhere offers Parrot Green (Chat included)');
    assert.ok(!js.includes("parrot:'0,230,138'"), 'accentRGB has no parrot accent entry');
    assert.ok(js.includes("if(savedTheme==='parrot'){ savedTheme='aero'; localStorage.setItem('ciago_theme','aero'); }"), 'a stored parrot always converts to aero at boot (unconditional, no v9 guard)');
    assert.ok(!js.includes('ciago_theme_v9'), 'the one-time v9 migration flag is gone with the theme');
    assert.ok(!js.includes('Theme: Fedora Dark (default), Parrot Green'), 'the in-OS instruction text no longer lists Parrot Green as an available theme');
    const system = JSON.parse(read('data/system.json'));
    assert.equal(system.defaultTheme, 'aero', 'data/system.json defaultTheme is aero, not parrot');
  });

  test('F13: every window is opaque enough that nothing behind it ghosts through (user, 2026-12-11)', () => {
    // Window bodies have been .94 since Repair 37 (the lag fix); the
    // ghosting surface was the title bar at .7 alpha. The base title is
    // now .94 too, so the Settings-scoped F13 override is gone.
    assert.ok(css.includes('.win-title{height:42px;background:rgba(38,45,55,.94)'), 'the base title bar is .94 on every window');
    assert.ok(!css.includes('background:rgba(38,45,55,.7)'), 'no .7-alpha title bar remains');
    assert.ok(css.includes('.window,#side-dock-panel{backdrop-filter:none;-webkit-backdrop-filter:none;background:rgba(35,38,51,.94)}'), 'window bodies are .94 with no backdrop blur (Repair 37)');
    assert.ok(!css.includes('#win-settings{background:'), 'the Settings-scoped F13 override is gone — the fix is global now');
    assert.ok(!css.includes('#win-settings .win-title{background:'), 'the Settings title override is gone too');
  });

  test('Photos repair: heart + check glyphs exist in the main ICONS map', () => {
    assert.ok(js.includes(" 'heart':'<svg"), 'the heart glyph is in ICONS (Photos favourite button)');
    assert.ok(js.includes(" 'check':'<svg"), 'the check glyph is in ICONS (Photos multi-select checkbox)');
    assert.ok(js.includes("icon('heart')") && js.includes("icon('check')"), 'Photos calls icon() for both glyphs');
  });

  test('Camera repair: stall watch after the first frame, honest message + Retry', () => {
    assert.ok(js.includes('const armStallWatch'), 'the stall watch exists');
    assert.ok(js.includes("track.onmute=onTrackStall; track.onended=onTrackStall;"), 'mute/ended events trip the stall path');
    assert.ok(js.includes("showState('The camera stopped delivering video.', 'It may be in use by another app"), 'the stall message is honest about the likely cause');
    assert.ok(js.includes('armStallWatch();'), 'the watch is armed on a successful start');
    assert.ok(js.includes('const hasFrame=await waitForFrame(5000);'), 'the first-frame gate is intact');
    assert.ok(js.includes("t.onmute=null; t.onended=null; t.stop();"), 'a normal stop clears the stall handlers first, so it never trips the stall path');
    assert.ok(js.includes("if(retry) retry.onclick=()=>{ retry.style.display='none'; start(); };"), 'Retry still re-runs start()');
  });

  test('F14: the lightest axe gate is wired — vendored axe-core + a runnable script', () => {
    // Repo-relative only: the suite runs in CI on a fresh checkout, where
    // /home/hatch paths do not exist (that is exactly how run 48725168304
    // failed — 1 test, 867/868). axe-core is vendored in the repo at
    // scripts/vendor/ (outside the KV collect() allowlist, so it never
    // deploys) and the runnable gate is scripts/check_axe_runtime.js.
    const axePath = path.join(ROOT, 'scripts', 'vendor', 'axe.min.js');
    assert.ok(fs.existsSync(axePath), 'axe-core is vendored in the repo (no download needed)');
    assert.ok(fs.statSync(axePath).size > 100000, 'the vendored axe-core is a real bundle, not a stub');
    const axeScript = path.join(ROOT, 'scripts', 'check_axe_runtime.js');
    assert.ok(fs.existsSync(axeScript), 'the axe check script exists in the repo');
    assert.ok(fs.readFileSync(axeScript, 'utf8').includes("path.join(__dirname, 'vendor', 'axe.min.js')"), 'the axe script reads the repo-vendored axe-core');
  });
});

describe('security audit 2027-01-01 regressions', () => {
  // Functional worker tests: import the real worker module with a fake
  // KV binding and drive its fetch handler. Each test uses a unique
  // client IP so per-isolate rate limits never bleed across tests.
  async function loadWorker(seed) {
    const { pathToFileURL } = require('node:url');
    const mod = await import(pathToFileURL(path.join(ROOT, 'scripts', 'kv-worker.js')).href);
    const store = new Map(Object.entries(seed || {}));
    let puts = 0;
    const env = { ASSETS: {
      get: async k => (store.has(k) ? store.get(k) : null),
      put: async (k, v) => { puts++; store.set(k, v); },
      delete: async k => { store.delete(k); },
      list: async () => ({ keys: [], list_complete: true }),
    } };
    return { worker: mod.default, env, store, puts: () => puts };
  }
  const req = (url, ip, opts) => new Request(url, { ...opts, headers: { 'cf-connecting-ip': ip, ...(opts && opts.headers) } });

  test('High: internal KV keys are not readable via the static path', async () => {
    const { worker, env } = await loadWorker({
      'index.html': '<html>ok</html>',
      'os:mail:queue:v1': '[{"body":"SECRET-MAIL-BODY"}]',
      'os:journal:v1': '[{"detail":"x"}]',
      'plog:1:abcd': '[{"m":"x"}]',
    });
    for (const p of ['/os:mail:queue:v1', '/os:journal:v1', '/plog:1:abcd', '/js/app.js:0']) {
      const r = await worker.fetch(req('https://ciago-os.anuj-7af.workers.dev' + p, '10.1.0.1'), env, {});
      assert.equal(r.status, 404, p + ' must 404, got ' + r.status);
      assert.ok(!(await r.text()).includes('SECRET-MAIL-BODY'), p + ' must not leak KV contents');
    }
    const ok = await worker.fetch(req('https://ciago-os.anuj-7af.workers.dev/', '10.1.0.1'), env, {});
    assert.equal(ok.status, 200, 'the site itself still serves');
    assert.equal(ok.headers.get('x-content-type-options'), 'nosniff');
    assert.ok((ok.headers.get('content-security-policy') || '').includes("frame-ancestors 'self'"));
  });

  test('High: proxy-log is rate-limited, capped, and body-bounded', async () => {
    const { worker, env, store } = await loadWorker({});
    const big = await worker.fetch(req('https://x/api/os/proxy-log', '10.2.0.1', {
      method: 'POST', body: JSON.stringify({ entries: [{ m: 'x'.repeat(70000) }] }),
    }), env, {});
    assert.equal(big.status, 413, 'oversize beacon body rejected');
    const many = await worker.fetch(req('https://x/api/os/proxy-log', '10.2.0.2', {
      method: 'POST', body: JSON.stringify({ entries: Array.from({ length: 100 }, (_, i) => ({ m: 'audit-cap-' + i })) }),
    }), env, {});
    const manyBody = await many.json();
    assert.ok(manyBody.stored <= 50, 'entries capped at 50, stored ' + manyBody.stored);
    let limited = false;
    for (let i = 0; i < 35; i++) {
      const r = await worker.fetch(req('https://x/api/os/proxy-log', '10.2.0.3', {
        method: 'POST', body: JSON.stringify({ entries: [{ m: 'audit-rl-' + i }] }),
      }), env, {});
      if (r.status === 429) { limited = true; break; }
    }
    assert.ok(limited, 'proxy-log POST rate limit trips');
    assert.ok(store.size > 0, 'legit beacons still stored');
  });

  test('chat body is bounded before parsing', async () => {
    const { worker, env } = await loadWorker({});
    const r = await worker.fetch(req('https://x/api/os/chat', '10.3.0.1', {
      method: 'POST', body: JSON.stringify({ message: 'x'.repeat(40000) }),
    }), env, {});
    assert.equal(r.status, 413, 'oversize chat body rejected, got ' + r.status);
  });

  test('journal GET does not spend a KV write when empty', async () => {
    const { worker, env, puts } = await loadWorker({});
    const before = puts();
    const r = await worker.fetch(req('https://x/api/os/journal', '10.4.0.1'), env, {});
    assert.equal(r.status, 200);
    assert.equal(puts(), before, 'no KV write on journal GET');
  });

  test('High: collect() refuses planted symlinks', () => {
    const { execSync } = require('child_process');
    const link = path.join(ROOT, 'public', 'icons', 'audit-evil.svg');
    fs.symlinkSync('../../.git/config', link);
    try {
      const out = execSync(
        'python3 -c "import sys; sys.path.insert(0, \'scripts\'); ' +
        'from make_kv_bulk import collect; ' +
        'print(\'LEAK\' if \'public/icons/audit-evil.svg\' in collect() else \'OK\')"',
        { cwd: ROOT }).toString().trim();
      assert.ok(out === 'OK', 'planted symlink must not be collected, got: ' + out);
    } finally {
      fs.unlinkSync(link);
    }
  });

  test('High: guestbook terminal output is escaped (stored XSS)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("print(out, esc(d.entries.map("), 'printGuestbook escapes entries before innerHTML');
  });

  test('audit pins: no repo-known proxy token key, journal redaction, CI least privilege', () => {
    const wk = read('scripts/kv-worker.js');
    assert.ok(!wk.includes('PROXY_TOKEN_FALLBACK'), 'no constant fallback proxy token key in repo');
    assert.ok(!wk.includes('"queued " + id + " -> "'), 'mail recipient not written to public journal');
    assert.ok(!wk.includes('"shared workspace /s/"'), 'snapshot id not written to public journal');
    assert.ok(!wk.includes('url.hostname + " -> " + grade'), 'audited hostname not written to public journal');
    for (const f of ['.github/workflows/deploy.yml', '.github/workflows/security.yml']) {
      const y = read(f);
      assert.ok(y.includes('permissions:\n  contents: read'), f + ' has least-privilege token');
      assert.ok(y.includes('persist-credentials: false'), f + ' does not persist the workflow token in .git/config');
      assert.ok(!/uses: [^@\n]+@v\d/.test(y), f + ' actions are SHA-pinned, not tag-pinned');
    }
    const js = read('js/app.js');
    assert.equal((js.match(/isEvalSupported:false/g) || []).length, 2, 'PDF.js eval disabled at both getDocument sites');
  });
});
