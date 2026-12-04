#!/usr/bin/env python3
"""Repair 25 (2026-12-04): the whole /home tree shows empty in Files
(user, 2026-12-04 15:06 IST, incognito screenshot image-93cda1f8.png — NOT a
stale tab: projects, skills, experience, desktop AND home are all empty,
while /root, /etc, /var DO have files).
Root cause: feOrigDir() walks the path segment by segment, resolving each
segment against its parent's feBaseList(). VFS has NO '/home' key, so
feBaseList('/home') is [] and the 'anuj' segment can never resolve — every
/home/* path returns null and feItems() returns []. /root, /etc, /var work
because VFS['/'] lists them and their keys exist. The Desktop folder has
the same problem for a second reason: 'Desktop' is not listed in
VFS['/home/anuj'] (it is a virtual folder backed by the DESK store).
Fix (two parts, both tiny):
  1. Add '/home': ['anuj'] to VFS — the only missing intermediate directory
     key (every other intermediate — '/', '/etc', '/var', '/var/log' — has one).
  2. A fallback in feOrigDir(): if a segment is not in its parent's listing
     and is not a moved folder, descend anyway when the candidate path is a
     known directory (a VFS key, a non-empty fileList, or a Desktop path);
     only a genuinely unknown path returns null. This covers Desktop and
     any other virtual/special directory. It cannot misfire for renames:
     a renamed folder IS in its parent's listing, so the hit check above
     catches it before the fallback is reached.
"""
import subprocess

def patch(path, old, new, must=1):
    with open(path) as f:
        s = f.read()
    n = s.count(old)
    assert n == must, f"{path}: expected {must} occurrence(s) of {old[:60]!r}, found {n}"
    with open(path, "w") as f:
        f.write(s.replace(old, new, 1))
    print(f"patched {path}: {old[:50]!r}")

patch("js/app.js",
      "const VFS = {\n '/home/anuj':",
      "const VFS = {\n '/home': ['anuj'],\n '/home/anuj':")
patch("js/app.js",
      "    if(movedFull){ orig=movedFull; continue; }\n    return null;",
      "    if(movedFull){ orig=movedFull; continue; }\n    /* Repair 25: the segment is a real directory even though it is not listed in its parent — /home has no VFS key of its own, and Desktop is a virtual folder backed by the DESK store. Descend if the candidate path is a known directory; only an unknown path fails. */\n    const cand=feFull(orig, sg);\n    if(VFS[cand] || fileList(cand).length || cand.indexOf('/home/anuj/Desktop')===0){ orig=cand; continue; }\n    return null;")

TESTS = """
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
      assert.ok(js.includes('function feBaseList(path){\\n  return fileList(path).concat(extraFolders[path]||[]);\\n}'), 'feBaseList still delegates to fileList (Repair 22)');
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
print("appended Repair 25 tests")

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
