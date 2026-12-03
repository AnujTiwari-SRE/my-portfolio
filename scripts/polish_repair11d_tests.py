#!/usr/bin/env python3
"""Append the Repair 11d describe to tests/test.js."""
APPEND = """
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
    eval(fnSrc.replace('function fileIconImg', 'var fileIconImg = function'));
    assert.strictEqual(fileIconImg('Projects', false), 'icons/win/folder-projects.png', 'dock: Projects (isDir false) is the developer folder');
    assert.strictEqual(fileIconImg('Projects', true), 'icons/win/folder-projects.png', 'Files: Projects (isDir true) is the same developer folder');
    assert.strictEqual(fileIconImg('Trash', false), 'icons/win/trash.png', 'Files Desktop: Trash (isDir false) is the trash icon');
    assert.strictEqual(fileIconImg('Trash', true), 'icons/win/trash.png', 'dock: Trash (isDir true) is the same trash icon');
    assert.strictEqual(fileIconImg('Desktop', true), 'icons/win/desktop.png', 'Desktop keeps its own icon');
  });
});
"""
s = open("tests/test.js").read()
assert "Repair round 11d" not in s, "Repair 11d describe already appended"
open("tests/test.js", "w").write(s.rstrip() + "\n" + APPEND)
print("appended Repair 11d describe")
