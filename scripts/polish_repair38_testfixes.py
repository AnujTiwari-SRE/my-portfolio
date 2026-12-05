#!/usr/bin/env python3
"""Repair 38 test fixes (round 2): the 5 failures after the first test pass.
1) public projects may link to GitHub OR GitLab (wexra is GitLab).
2) no-tearing test: the tile 2px overlap is gone with the tiles.
3) wobble Repair-12 test: tile matrix -> clip-path.
4) sidebar test: This PC row is gone, Browser storage is the main entry.
(The projects/*.md test is fixed by the two new .md files, not by a test change.)
"""
P = 'tests/test.js'
s = open(P, encoding='utf-8').read()

def rep(old, new, msg):
    global s
    assert s.count(old) == 1, f'not unique/found: {msg}\n---\n{old[:140]}'
    s = s.replace(old, new)

# 1) public project link: GitHub or GitLab.
rep("""    // Every public project must have a GitHub URL.
    for (const p of projects) {
      if (p.visibility === 'public') {
        assert.ok(
          typeof p.githubUrl === 'string' && p.githubUrl.startsWith('https://github.com/'),
          `${p.slug}: public project needs a github.com URL`,
        );
      }
    }""",
"""    // Every public project must have a GitHub or GitLab URL.
    for (const p of projects) {
      if (p.visibility === 'public') {
        assert.ok(
          typeof p.githubUrl === 'string' && (p.githubUrl.startsWith('https://github.com/') || p.githubUrl.startsWith('https://gitlab.com/')),
          `${p.slug}: public project needs a github.com or gitlab.com URL`,
        );
      }
    }""",
    'public project link')

# 2) no-tearing test: tiles are gone, the wobble is one clip-path polygon.
rep("  test('no tearing: genie is one layer, wobble tiles overlap by 2px', () => {",
    "  test('no tearing: genie is one layer, wobble is one clip-path polygon (Repair 38)', () => {",
    'no-tearing name')
rep("    assert.ok(js.includes(\"t.style.width = (tw + 2) + 'px'\"), 'the wobble tiles overlap by 2px (1px overhang each side, Repair 10) so no seam opens between them');",
    "    assert.ok(js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && !js.includes('function wobbleBuildTiles'), 'the wobble is one clip-path polygon on the window itself, so there is no seam to open (Repair 38)');",
    'no-tearing body')

# 3) wobble Repair-12 test: name + tile matrix + bend message.
rep("  test('wobble: spring grid + 3x3 tiles that bend the window like a page (Repair 12 revert of the Repair 11 tilt)', () => {",
    "  test('wobble: spring grid + single clip-path outline (Repair 38 replaces the Repair 12 tiles)', () => {",
    'wobble R12 name')
rep("    assert.ok(js.includes(\"t.el.style.transform = 'matrix(' + a.toFixed(4)\"), 'each tile is deformed by its own matrix from the grid points');",
    "    assert.ok(js.includes('function wobbleRenderClip(el, m, rect, dx, dy)') && js.includes('const ring=[[0,0],[1,0],[2,0],[3,0],[3,1],[3,2],[3,3],[2,3],[1,3],[0,3],[0,2],[0,1]]'), 'the outline is one clip-path polygon from the grid outer ring, not tile matrices');",
    'wobble R12 matrix')
rep("    assert.ok(!js.includes('WOB_MAX_ROT') && !js.includes('targetRot'), 'no rigid tilt any more — the bend comes from the tiles, not a rotation');",
    "    assert.ok(!js.includes('WOB_MAX_ROT') && !js.includes('targetRot'), 'no rigid tilt any more — the wobble comes from the clip-path polygon, not a rotation');",
    'wobble R12 tilt msg')

# 4) sidebar test: This PC row gone, Browser storage is the main entry.
rep("    test('sidebar: Quick Access / This PC / Places, only real home folders, no dead Downloads/Documents entries', ()=>{\n      assert.ok(js.includes('Quick Access'), 'Quick Access section exists');\n      assert.ok(js.includes('This PC'), 'This PC section exists');",
    "    test('sidebar: Quick Access / Browser storage / Places, only real home folders, no dead Downloads/Documents entries', ()=>{\n      assert.ok(js.includes('Quick Access'), 'Quick Access section exists');\n      assert.ok(js.includes('Browser storage'), 'Browser storage is the main storage entry');\n      assert.ok(!js.includes(\"This PC</span></button>\"), 'no This PC sidebar row');",
    'sidebar test name+row')
rep("      assert.ok(js.includes(\"data-pc-x=\\\"1\\\"\"), 'This PC expands inline');",
    "      assert.ok(!js.includes('data-pc-x'), 'no This PC expand chevron');\n      assert.ok(js.includes('data-thispc'), 'Browser storage still navigates to the thispc view');",
    'sidebar chevron')

open(P, 'w', encoding='utf-8').write(s)
print('Repair 38 test fixes (round 2) applied')
