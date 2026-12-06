#!/usr/bin/env python3
"""Repair 50 (2/4): hide the scrollbars in the DB Studio sidebar
(css/styles.css).

The tree body's vertical scrollbar is visible on the right edge of the
sidebar in the user's screenshot. Hide it while keeping scrolling fully
working — the same pattern the File Explorer sidebar already uses
(.file-layout .sidebar: scrollbar-width:none +
::-webkit-scrollbar{display:none}). The History list in the same panel
gets the same treatment. Nothing else changes (the results table keeps
its own scrolling behaviour).
"""
import io

P = 'css/styles.css'
s = io.open(P, encoding='utf-8').read()

old_tree = ".db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden}"
assert old_tree in s, 'tree-body rule not found'
new_tree = (".db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}\n"
            ".db-side .db-tree-body::-webkit-scrollbar{display:none}")
s = s.replace(old_tree, new_tree, 1)

old_hist = ".db-side #db-hist{flex-shrink:0;max-height:132px;overflow-y:auto;overflow-x:hidden}"
assert old_hist in s, 'history rule not found'
new_hist = (".db-side #db-hist{flex-shrink:0;max-height:132px;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}\n"
            ".db-side #db-hist::-webkit-scrollbar{display:none}")
s = s.replace(old_hist, new_hist, 1)

io.open(P, 'w', encoding='utf-8').write(s)
print('css/styles.css: DB Studio sidebar tree + History scrollbars hidden (scrolling kept)')
