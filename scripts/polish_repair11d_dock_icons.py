#!/usr/bin/env python3
"""Repair 11d: the side dock shows the wrong icons for Projects and Trash.

USER REPORT (2026-12-04 00:44 IST, three screenshots): in the side dock,
Projects shows a plain blue folder and Trash shows a blue/yellow bin —
but File Explorer shows Projects as the white developer folder and
Trash as the white trash icon. The dock should match File Explorer.

ROOT CAUSE (verified by evaluating the real functions): the icon is
decided by the isDir flag, and the dock and Files compute isDir
DIFFERENTLY for the same item.
- Dock: isDir = !!DESK.dirs['/home/anuj/Desktop/'+name]. Projects is
  NOT a key in DESK.dirs, so isDir=false -> fileIconImg returns null ->
  the dock falls back to the blue folder glyph.
- Files (Desktop folder): isDir = isDirItem(f, path), which checks VFS.
  VFS has no '/home/anuj/Desktop/Projects' or '/home/anuj/Desktop/Trash'
  key, so isDir=false there too -> Projects returns null, Trash returns
  trash.png.
- Files (This PC User Folders): passes isDir=true explicitly -> Projects
  returns folder-projects.png.
So the same item gets three different icons depending on where you look.

FIX: resolve Projects and Trash by NAME first, before the isDir branch.
The icon then depends only on the name, so the dock, the Files Desktop
folder and the This PC User Folders can never disagree again. (Desktop
keeps its own image via the isDir branch, as before.)
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: anchor not unique/found ({n}): {old[:100]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched: {old[:70]!r}...")

patch("js/app.js",
  "function fileIconImg(name, isDir){ const n=(name||''); if(isDir){ if(n==='Projects') return FILE_ICON_IMG.folderProjects; if(n==='Desktop') return FILE_ICON_IMG.desktop; return FILE_ICON_IMG.folder; } const l=n.toLowerCase(); if(l==='trash') return FILE_ICON_IMG.trash;",
  "function fileIconImg(name, isDir){ const n=(name||''); const l=n.toLowerCase(); /* Repair 11d: Projects and Trash resolve by NAME, before the isDir branch — the dock and Files computed isDir differently for the same item, so they showed different icons. */ if(l==='projects') return FILE_ICON_IMG.folderProjects; if(l==='trash') return FILE_ICON_IMG.trash; if(isDir){ if(n==='Desktop') return FILE_ICON_IMG.desktop; return FILE_ICON_IMG.folder; }")

print("polish_repair11d_dock_icons: ok")
