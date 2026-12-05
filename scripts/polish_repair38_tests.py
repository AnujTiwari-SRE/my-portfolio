#!/usr/bin/env python3
"""Repair 38 tests: update counts (8->10 projects, 11->16 PRs), update the
wobble tile assertions to the single-layer clip-path render, and add the
Repair 38 describe block (Terminal here cwd, sidebar, wobble, GitLab).
"""
import sys

P = 'tests/test.js'
s = open(P, encoding='utf-8').read()
orig_len = len(s)

def rep(old, new, msg):
    global s
    assert s.count(old) == 1, f'not unique/found: {msg}\n---\n{old[:120]}'
    s = s.replace(old, new)

# ---- Part 4: projects 8 -> 10 ----
rep("describe('projects.json — 8 projects', () => {",
    "describe('projects.json — 10 projects', () => {", 'projects describe')
rep("    { slug: 'contribution-city', githubUrl: 'https://github.com/AnujTiwari-Student/contribution-city' },\n  ];",
    "    { slug: 'contribution-city', githubUrl: 'https://github.com/AnujTiwari-Student/contribution-city' },\n    { slug: 'osier', githubUrl: null },\n    { slug: 'wexra', githubUrl: 'https://gitlab.com/ciago-technologies-group/wexra' },\n  ];",
    'projects EXPECTED')
rep("  test('has exactly 8 projects, in order, each with name/stack/description', () => {",
    "  test('has exactly 10 projects, in order, each with name/stack/description', () => {",
    'projects count test name')
rep("    assert.equal(projects.length, 8, `expected 8 projects, got ${projects.length}`);",
    "    assert.equal(projects.length, 10, `expected 10 projects, got ${projects.length}`);",
    'projects length')
rep("  test('instruction.txt covers terminal, all 8 projects, hacker mode, scheduler, settings, search', () => {",
    "  test('instruction.txt covers terminal, all 10 projects, hacker mode, scheduler, settings, search', () => {",
    'instruction test name')
rep("openWindow('projects','Projects — 8 + Open Source', '')",
    "openWindow('projects','Projects — 10 + Open Source', '')",
    'Projects window title')
rep("assert.ok(js.includes(\"if(path==='/home/anuj/projects') return D.projects.map(p=>p.slug+'.md');\"), 'Projects resolves to the 8 project .md files via fileList');",
    "assert.ok(js.includes(\"if(path==='/home/anuj/projects') return D.projects.map(p=>p.slug+'.md');\"), 'Projects resolves to the 10 project .md files via fileList');",
    'project md files')

# ---- Part 4: opensource 11 -> 16 ----
rep("describe('opensource.json — 11 PRs, 1 merged', () => {",
    "describe('opensource.json — 16 PRs (11 GitHub + 5 GitLab), 1 merged', () => {",
    'opensource describe')
rep("    assert.equal(o.opened, 11);",
    "    assert.equal(o.opened, 16);",
    'opened count')
rep("    assert.equal(o.prs.length, 11, `expected 11 PR entries, got ${o.prs.length}`);",
    "    assert.equal(o.prs.length, 16, `expected 16 PR entries, got ${o.prs.length}`);",
    'prs length')
rep("    const open = o.prs.filter((p) => p.status.startsWith('Open'));\n    assert.equal(open.length, 10);",
    "    const open = o.prs.filter((p) => p.status.startsWith('Open'));\n    assert.equal(open.length, 15);",
    'open count')
rep("      assert.ok(typeof p.url === 'string' && p.url.startsWith('https://github.com/'), 'PR url');",
    "      assert.ok(typeof p.url === 'string' && (p.url.startsWith('https://github.com/') || p.url.startsWith('https://gitlab.com/')), 'PR url (GitHub or GitLab)');",
    'PR url accepts GitLab')

# ---- Part 3: wobble tile assertions -> single-layer clip-path ----
rep("  test('drag is wobbly (GNOME, user 2026-12-03): spring lag + page-like tile bend, settles flat, position committed on drop', () => {",
    "  test('drag is wobbly (GNOME, user 2026-12-03): spring lag + single-layer clip-path outline, settles flat, position committed on drop', () => {",
    'drag test name')
rep("    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleBuildTiles(el)') && js.includes('function wobbleRenderTiles(built, m)'), 'the drag runs on the Compiz spring grid + 3x3 tiles (Repair 12 revert — the user says the page-like bend was a very smooth transition)');",
    "    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && !js.includes('function wobbleBuildTiles(el)') && !js.includes('function wobbleRenderTiles(built, m)'), 'the drag runs on the Compiz spring grid + a single clip-path polygon (Repair 38 — no tiles, no tear)');",
    'drag wobble render')
rep("    assert.ok(js.includes(\"t.el.style.transform = 'matrix(' + a.toFixed(4)\"), 'each tile is deformed by its own matrix from the spring grid, so the window bends like a page');",
    "    assert.ok(js.includes(\"el.style.clipPath=s+')'\") && js.includes(\"el.style.transform='translate3d('+dx.toFixed(1)\"), 'the outline is one clip-path polygon + the drag translate on the window itself (no tile matrices)');",
    'drag clip-path')
rep("    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleStep(m, dt)') && js.includes('function wobbleBuildTiles(el)'), 'the Compiz spring grid + 3x3 tiles exist (Repair 12 revert — the page-like bend)');",
    "    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleStep(m, dt)') && js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && !js.includes('function wobbleBuildTiles(el)'), 'the Compiz spring grid exists and renders as one clip-path polygon (Repair 38 — no tiles)');",
    'wobbly drag grid')
rep("    assert.ok(js.includes(\"t.el.style.transform = 'matrix(' + a.toFixed(4)\"), 'each tile is deformed by its own matrix from the grid');",
    "    assert.ok(js.includes('const ring=[[0,0],[1,0],[2,0],[3,0],[3,1],[3,2],[3,3],[2,3],[1,3],[0,3],[0,2],[0,1]]'), 'the clip polygon is the grid outer ring (12 boundary points)');",
    'wobble ring')
# The teardown assertion appears TWICE (two describe blocks) — replace both.
_td_old = "    assert.ok(js.includes('function wobbleTeardown(el, commit)'), 'a mid-settle drag tears the tiles down and commits first, so it never jumps');"
_td_new = "    assert.ok(js.includes('function wobbleTeardown(el, commit)'), 'a mid-settle drag clears the clip and commits first, so it never jumps');"
assert s.count(_td_old) == 2, f"expected 2 teardown assertions, got {s.count(_td_old)}"
s = s.replace(_td_old, _td_new)
rep("    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleStep(m, dt)') && js.includes('function wobbleBuildTiles(el)') && js.includes('function wobbleRenderTiles(built, m)'), 'the wobble is the Compiz spring grid + 3x3 tiles (Repair 12 revert)');",
    "    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleStep(m, dt)') && js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && !js.includes('function wobbleBuildTiles(el)') && !js.includes('function wobbleRenderTiles(built, m)'), 'the wobble is the Compiz spring grid + one clip-path polygon (Repair 38 — no tiles)');",
    'wobble grid+render')
rep("    assert.ok(js.includes('function wobbleBuildTiles(el)') && css.includes('.wob-tile{'), 'the tiles are back — the user says the page-like bend was a very smooth transition');",
    "    assert.ok(!js.includes('function wobbleBuildTiles(el)') && !css.includes('.wob-tile{') && !css.includes('.wob-layer{'), 'no tiles and no tile CSS any more — one element, one clip-path, no seams');",
    'tiles gone')
# (teardown msg 2 was the same assertion — already replaced by the block above)
rep("    assert.ok(js.includes('function wobbleBuildTiles(el)') && css.includes('.wob-tile .window{backdrop-filter:none !important'), 'the wobble tiles are back (Repair 12), and the clones carry solid glass, not the live backdrop blur');",
    "    assert.ok(css.includes('.genie-strip .window{backdrop-filter:none !important') && !js.includes('wobbleBuildTiles'), 'the genie strip carries solid glass not live blur, and the wobble has no clones at all (Repair 38)');",
    'smoothness clones')
rep("  test('dragging bends like a page (tiles), and full-screen windows drag flat', () => {",
    "  test('dragging wobbles as one piece (single clip-path), and full-screen windows drag flat', () => {",
    'dragging bends name')
rep("    assert.ok(js.includes('function wobbleBuildTiles(el)') && js.includes('function wobbleRenderTiles(built, m)'), 'the drag bends the window through 9 tiles, not a rigid tilt (Repair 12)');",
    "    assert.ok(js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && !js.includes('function wobbleBuildTiles(el)'), 'the drag wobbles the window as one clip-path polygon, not a rigid tilt and not 9 tiles (Repair 38)');",
    'dragging bends body')
rep("    assert.ok(!js.includes('const w=el._wob; setTimeout(()=>{ if(el._wob===w) wobbleTeardown(el,true); },600)'), 'no forced 600ms timeout any more — the tile wobble settles in its own frame loop');",
    "    assert.ok(!js.includes('const w=el._wob; setTimeout(()=>{ if(el._wob===w) wobbleTeardown(el,true); },600)'), 'no forced 600ms timeout any more — the wobble settles in its own frame loop');",
    '600ms timeout msg')
rep("    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleBuildTiles(el)') && js.includes('function wobbleRenderTiles(built, m)'), 'the spring grid + 3x3 tiles are back');",
    "    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && !js.includes('function wobbleBuildTiles(el)'), 'the spring grid is back with a single clip-path render (Repair 38 — tiles removed)');",
    'spring grid back')
rep("    assert.ok(css.includes('.wob-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}') && css.includes('.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}'), 'the tile CSS is back');",
    "    assert.ok(!css.includes('.wob-layer{') && !css.includes('.wob-tile{') && !css.includes('.wob-clip{'), 'the tile CSS is gone (Repair 38)');",
    'tile CSS gone')
rep("  test('the wobble math is right: the anchor follows the pointer, the springs lag, the tiles deform', () => {",
    "  test('the wobble math is right: the anchor follows the pointer, the springs lag, the outline follows', () => {",
    'wobble math name')

# ---- Repair 38 describe block (appended at the end) ----
block = """
describe('Repair 38 — Terminal here cwd, sidebar, single-layer wobble, GitLab', () => {
  test('Part 1: Terminal here sets cwd to the folder, then setTermTitle()', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("cwd=en.dir?(en.nav||en.full):(en.origPath||'/home/anuj'); setTermTitle();"), 'This PC branch: dir -> its path, file -> parent folder');
    assert.ok(js.includes("cwd=en.dir?((en.effParent||path)+'/'+en.name):path; setTermTitle();"), 'main branch: dir -> full path, file -> current folder');
    assert.ok(js.includes("cwd=(path==='thispc'||path==='trash')?'/home/anuj':path; setTermTitle();"), 'empty-space menu: cwd = current folder (thispc/trash fall back to /home/anuj)');
    assert.ok(!js.includes("{label:'Terminal here', fn:()=>openTerminal()}"), 'no Terminal-here action still opens the terminal without setting cwd');
  });

  test('Part 2: no This PC sidebar row/heading, Browser storage is the top-level storage entry', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes("'<div class=\\"sb-h\\">This PC</div>'"), 'no This PC sidebar heading');
    assert.ok(!js.includes("feFolderSVG('This PC')"), 'no This PC sidebar button');
    assert.ok(!js.includes('data-pc-x'), 'no This PC expand chevron');
    assert.ok(!js.includes('_fePcOpen'), 'the This PC toggle state is gone');
    assert.ok(js.includes("data-thispc=\\"1\\"") && js.includes('Browser storage'), 'a Browser storage button exists');
    assert.ok(js.includes("'<button data-thispc=\\"1\\" class=\\"'+(isThisPC?'on':'')+'\\"><span class=\\"sb-ico\\"><img src=\\"icons/win/drive.png\\" alt=\\"\\" draggable=\\"false\\"></span><span>Browser storage</span></button>'"), 'Browser storage is a top-level button (drive icon, data-thispc=1)');
    assert.ok(js.includes("data-st=\\"External Storage\\"") && js.includes("data-st=\\"Network Locations\\""), 'External Storage and Network Locations stay');
    assert.ok(js.includes("'<div class=\\"sb-h\\">Places</div>'"), 'Places section stays');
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
    assert.equal(o.opened, 16, 'opened is 16 (11 GitHub + 5 GitLab)');
    assert.equal(o.prs.length, 16);
    const gitlab = o.prs.filter((p) => p.url.startsWith('https://gitlab.com/'));
    assert.equal(gitlab.length, 5, 'exactly 5 GitLab MRs');
    for (const n of [9714, 8098, 9712, 9675, 4616]) {
      assert.ok(gitlab.some((p) => p.number === n), `GitLab MR ${n} present`);
    }
    assert.ok(gitlab.every((p) => p.status === 'Open'), 'all 5 GitLab MRs are Open');
    assert.ok(!o.prs.some((p) => /test:|Token verify|Serve live verification/i.test(p.title)), 'no throwaway local-ci test MRs');
    assert.equal(o.merged, 1, 'merged stays 1');
    assert.equal(o.goalMerged, 100, 'goal stays 100');
    assert.ok(o.summary.includes('11 GitHub + 5 GitLab'), 'summary mentions GitHub + GitLab');
  });
});
"""
s = s.rstrip() + '\n' + block
open(P, 'w', encoding='utf-8').write(s)
print(f'Tests updated: {orig_len} -> {len(s)} chars, Repair 38 block appended')
