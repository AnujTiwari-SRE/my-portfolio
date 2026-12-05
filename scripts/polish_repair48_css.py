#!/usr/bin/env python3
"""Repair 48 (3/7): CSS — short opener strip, wider DB Studio sidebar + rail +
collapsible tree, Project Hub side panel wider. No backdrop-filter, no
animations (chevron rotate is a transition on user action only)."""
import io

P = 'css/styles.css'
s = io.open(P, encoding='utf-8').read()

def rep(old, new, tag):
    global s
    assert old in s, 'anchor not found: ' + tag
    s = s.replace(old, new, 1)
    print('css: ' + tag)

# --- Item 1: opener — short strip, File Explorer window background, centred chevron.
# The File Explorer window's background is .window's rgba(35,38,51,.78) (line 150).
rep('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:calc(100vh - 32px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));pointer-events:none;z-index:39;background:linear-gradient(180deg,#22d3ee,#8b5cf6);border-radius:0 4px 4px 0;transition:opacity .3s}',
    '#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:39;background:rgba(35,38,51,.78);border-radius:0 4px 4px 0;transition:opacity .3s}',
    'opener is a short 8px strip, File Explorer black-translucent bg, flex-centred')
rep('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:24px;height:calc(100vh - 32px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));z-index:41;cursor:pointer}',
    '#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:24px;height:60vh;z-index:41;cursor:pointer}',
    'hit area follows the short strip height (JS sets the real height)')
rep("#sd-edge-hit:focus-visible{outline:2px solid var(--green2);outline-offset:2px}",
    "#sd-edge-hit:focus-visible{outline:2px solid var(--green2);outline-offset:2px}\n.sd-edge-chev{flex:none;width:6px;height:10px}",
    'chevron svg sized to fit the 8px strip')

# --- Item 2a: sidebar wider (332px, the opened dock width), row layout, no x-scroll.
rep('.db-side{width:200px;flex-shrink:0;display:flex;flex-direction:column;overflow:hidden;padding:12px;border-right:1px solid var(--border);background:rgba(35,38,51,.72)}',
    '.db-side{width:332px;flex-shrink:0;display:flex;flex-direction:row;overflow:hidden;overflow-x:hidden;border-right:1px solid var(--border);background:rgba(35,38,51,.72)}\n'
    '.db-rail{flex-shrink:0;width:52px;display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 0;border-right:1px solid var(--border);background:rgba(0,0,0,.18)}\n'
    '.db-rail-ico{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;background:none;border:0;border-radius:8px;color:var(--muted);cursor:pointer;padding:0}\n'
    '.db-rail-ico .ic{width:20px;height:20px}\n'
    '.db-rail-ico:hover{color:var(--text);background:rgba(255,255,255,.06)}\n'
    '.db-rail-ico.on{color:#22d3ee;background:rgba(34,211,238,.12);box-shadow:inset 2px 0 0 #22d3ee}\n'
    '.db-rail-sp{flex:1}\n'
    '.db-side-main{flex:1;min-width:0;display:flex;flex-direction:column;overflow:hidden;padding:12px}',
    'sidebar 332px + icon rail + main column (background unchanged)')

# --- Item 2b: tree — nested groups replace the flat indents; never scrolls on x.
rep('.db-tree{font-size:13px}',
    '.db-tree{font-size:13px;overflow-x:hidden}',
    'tree never scrolls on x')
rep('.db-node{padding:3px 0;color:var(--text)}',
    '.db-node{padding:3px 0;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n'
    '.db-node.db-parent{display:flex;align-items:center;gap:4px;padding:2px 0}\n'
    '.db-node.db-parent>span{min-width:0;overflow:hidden;text-overflow:ellipsis}',
    'tree rows stay on one line')
rep('.db-ind1{padding-left:14px}\n.db-ind2{padding-left:28px}\n.db-ind3{padding-left:42px}\n.db-ind4{padding-left:56px}\n.db-tree .db-tbl{padding-left:70px}\n.db-tree .db-col{padding-left:84px}',
    '.db-children{padding-left:14px}\n'
    '.db-group.collapsed>.db-children{display:none}\n'
    '.db-tbl-row{display:flex;align-items:center;gap:2px}\n'
    '.db-chev{flex:none;width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;background:none;border:0;color:var(--muted);cursor:pointer;padding:0;border-radius:4px}\n'
    '.db-chev:hover{color:#22d3ee}\n'
    '.db-chev svg{width:10px;height:10px;transition:transform .15s ease}\n'
    '.db-group.collapsed .db-chev svg{transform:rotate(-90deg)}\n'
    '.db-tree.db-filtering .db-group.collapsed>.db-children{display:block}',
    'nested groups + collapse chevrons (flat indents gone)')
rep('.db-tbl{display:flex;align-items:center;gap:6px}',
    '.db-tbl{display:flex;align-items:center;gap:6px;flex:1;min-width:0}',
    'table button shares its row with the chevron')
rep('.db-side .db-tree-body{flex:1;min-height:0;overflow:auto}',
    '.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden}',
    'tree body scrolls vertically only')
rep('.db-side #db-hist{flex-shrink:0;max-height:132px;overflow:auto}',
    '.db-side #db-hist{flex-shrink:0;max-height:132px;overflow-y:auto;overflow-x:hidden}',
    'history scrolls vertically only')
rep('.db-ind5{padding-left:70px}\n.db-ind6{padding-left:84px}\n',
    '',
    'dead deep-indent rules removed')

# --- Item 2c: the rail switches views on desktop too (mtab panels).
rep('.db-panel-tree,.db-panel-schema,.db-panel-logs{display:none;padding:12px}',
    '.db-panel-tree,.db-panel-schema,.db-panel-logs{display:none;padding:12px}\n'
    '.db-wrap[data-mtab="tree"] .db-panel-editor{display:none}\n'
    '.db-wrap[data-mtab="tree"] .db-panel-tree{display:block}\n'
    '.db-wrap[data-mtab="schema"] .db-panel-editor{display:none}\n'
    '.db-wrap[data-mtab="schema"] .db-panel-schema{display:block}\n'
    '.db-wrap[data-mtab="logs"] .db-panel-editor{display:none}\n'
    '.db-wrap[data-mtab="logs"] .db-panel-logs{display:block}',
    'rail/tab view switching works on desktop (editor/tree/schema/logs)')

# --- Item 3: Project Hub side panel wider (desktop only; tablet/phone rules untouched).
rep('.ph-side{width:230px;flex-shrink:0;overflow:auto;padding:12px;border-right:1px solid var(--border)}',
    '.ph-side{width:280px;flex-shrink:0;overflow:auto;padding:12px;border-right:1px solid var(--border)}',
    'Project Hub side panel 230px -> 280px')

io.open(P, 'w', encoding='utf-8').write(s)
print('css done')
