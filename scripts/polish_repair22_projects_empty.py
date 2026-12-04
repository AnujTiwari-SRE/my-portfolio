#!/usr/bin/env python3
"""Repair 22 (2026-12-04): Projects folder shows empty (live regression from
Repair 20, user screenshot image-4898d3cf.png).
Root cause: feBaseList() rebuilt the folder listing from VFS directly
(VFS[path]||[]) plus Desktop/deskList, bypassing fileList(). But
VFS['/home/anuj/projects'] is [] — an empty placeholder key (it only exists so
isDirItem() recognises Projects as a folder). The 8 project .md files come
from fileList()'s special case (D.projects.map(p=>p.slug+'.md')), and the SSH
keys from fileList()'s .ssh special case. So Projects (and .ssh) rendered
"This folder is empty" / "0 items".
Fix: feBaseList() delegates to fileList(), which already handles Desktop
(deskList), .ssh, projects, and every VFS key. One line; no new behaviour.
"""
import subprocess

def patch(path, old, new, must=1):
    with open(path) as f:
        s = f.read()
    n = s.count(old)
    assert n == must, f"{path}: expected {must} occurrence(s) of {old[:60]!r}, found {n}"
    with open(path, "w") as f:
        f.write(s.replace(old, new, 1))
    print(f"patched {path}")

patch("js/app.js",
      "function feBaseList(path){\n  if(path.indexOf('/home/anuj/Desktop')===0) return deskList(path);\n  return (VFS[path]||[]).concat(extraFolders[path]||[]);\n}",
      "function feBaseList(path){\n  return fileList(path).concat(extraFolders[path]||[]);\n}")

TESTS = """
  // ------------------------------------------------ Repair round 22 (2026-12-04)
  describe('Repair round 22: Projects folder must not show empty (feBaseList must use fileList)', ()=>{
    const js = read('js/app.js');
    test('feBaseList delegates to fileList instead of reading VFS directly', ()=>{
      assert.ok(js.includes('function feBaseList(path){\\n  return fileList(path).concat(extraFolders[path]||[]);\\n}'), 'feBaseList returns fileList(path) + extraFolders');
      assert.ok(!js.includes("function feBaseList(path){\\n  if(path.indexOf('/home/anuj/Desktop')===0) return deskList(path);"), 'the old VFS-direct feBaseList is gone');
    });
    test('fileList still owns every special case feBaseList needs', ()=>{
      assert.ok(js.includes("if(path==='/home/anuj/projects') return D.projects.map(p=>p.slug+'.md');"), 'Projects resolves to the 8 project .md files via fileList');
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
"""

with open("tests/test.js") as f:
    t = f.read()
assert t.rstrip().endswith("});"), "tests/test.js does not end with the top-level describe close"
t = t.rstrip()
assert t.endswith("});")
t = t[: t.rfind("});")] + TESTS + "\n});\n"
with open("tests/test.js", "w") as f:
    f.write(t)
print("appended Repair 22 tests")

for cmd in (["node", "--check", "js/app.js"],
            ["node", "--check", "scripts/kv-worker.js"],
            ["node", "--check", "tests/test.js"]):
    subprocess.run(cmd, check=True)
print("node --check OK (Node 24)")
subprocess.run(["node", "--test", "tests/test.js"], check=True)
print("node --test OK (Node 24)")
for cmd in (["/home/hatch/workspace/tools/node20/bin/node", "--check", "js/app.js"],
            ["/home/hatch/workspace/tools/node20/bin/node", "--check", "scripts/kv-worker.js"],
            ["/home/hatch/workspace/tools/node20/bin/node", "--check", "tests/test.js"]):
    subprocess.run(cmd, check=True)
print("node --check OK (Node 20)")
subprocess.run(["/home/hatch/workspace/tools/node20/bin/node", "--test", "tests/test.js"], check=True)
print("node --test OK (Node 20)")
