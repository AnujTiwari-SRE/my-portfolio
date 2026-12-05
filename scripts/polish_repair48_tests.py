#!/usr/bin/env python3
"""Repair 48 (5/7): tests — update the pinned assertions the new geometry
breaks (all deliberate changes) + add the Repair 48 describe block."""
import io

P = 'tests/test.js'
s = io.open(P, encoding='utf-8').read()

def rep(old, new, tag):
    global s
    assert old in s, 'anchor not found: ' + tag
    s = s.replace(old, new, 1)
    print('test: ' + tag)

def rep_all(old, new, tag):
    global s
    assert old in s, 'anchor not found: ' + tag
    n = s.count(old)
    s = s.replace(old, new)
    print('test: %s (%d occurrences)' % (tag, n))

FULL_RULE = "#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:39;background:rgba(35,38,51,.78)"

# --- stale "full height" messages (assertions themselves still pass) ---
rep("'the sliver sits on the left edge of the screen, full height (Repair 47)'",
    "'the sliver sits on the left edge of the screen, short strip (Repair 48)'",
    'sliver message: short strip')
rep_all("'the sliver hit area is a 24px-wide full-height strip on the left edge (Repair 47)'",
        "'the sliver hit area is a 24px-wide short strip on the left edge (Repair 48)'",
        'hit-area message: short strip')
rep("'the sliver has no glow (Repair 47) — the accent cyan is only the gradient and the focus ring'",
    "'the sliver has no glow (Repair 48) — the accent cyan is only the chevron and the focus ring'",
    'glow message: chevron, not gradient')

# --- 2629/2630: gradient -> File Explorer background + chevron present ---
rep("""    assert.ok(css.includes('background:linear-gradient(180deg,#22d3ee,#8b5cf6)') && !html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-fill"') && !html.includes('id="sd-edge-line"'), 'the opener is an 8px sliver in our cyan->violet gradient, no svg bump (Repair 47)');""",
    """    assert.ok(css.includes('""" + FULL_RULE + """') && !html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-fill"') && !html.includes('id="sd-edge-line"'), 'the opener is a short 8px strip in the File Explorer black-translucent background, no svg bump (Repair 48)');""",
    '2629: opener background is File Explorer black-translucent')
rep("""    assert.ok(!html.includes('id="sd-edge-cv"'), 'the sliver has no chevron and no grip line (Repair 47)');""",
    """    assert.ok(html.includes('<svg class="sd-edge-chev"') && html.includes('stroke="#22d3ee"'), 'the short strip has a cyan chevron in its centre (Repair 48)');""",
    '2630: chevron present in the strip')

# --- 3721/3722: full-height gradient strip -> short strip + chevron ---
rep("""      assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:calc(100vh - 32px'), 'the sliver is an 8px gradient strip, pointer-events none (Repair 47)');""",
    """      assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh'), 'the sliver is a short 8px strip (60vh fallback, JS sizes it to the dock panel), pointer-events none (Repair 48)');""",
    '3721: short strip height')
rep("""      assert.ok(css.includes('background:linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the sliver gradient is our cyan->violet (Repair 47)');""",
    """      assert.ok(html.includes('<svg class="sd-edge-chev"'), 'the strip carries the centred chevron (Repair 48)');""",
    '3722: chevron in the strip')

# --- 3916/3917: exact empty div -> div holding the chevron ---
rep("""      assert.ok(html.includes('<div id="sd-edge" aria-hidden="true"></div>'), 'the opener is a div, not an svg');""",
    """      assert.ok(html.includes('<div id="sd-edge" aria-hidden="true"><svg class="sd-edge-chev"'), 'the opener is a div holding a chevron svg, not an svg bump');""",
    '3916: opener div holds the chevron')
rep("""'no svg bump, no gradient def, no fill/line/chevron elements'""",
    """'no svg bump, no gradient def, no fill/line elements (the chevron is a class, not an id)'""",
    '3917: chevron message')

# --- 3923/3924/3927: styles — full rule + chevron + short hit area ---
rep("""      assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:calc(100vh - 32px'), 'the sliver is fixed on the left edge, 8px wide, full height');""",
    """      assert.ok(css.includes('""" + FULL_RULE + """'), 'the sliver is a short 8px strip in the File Explorer background, chevron centred by flex');""",
    '3923: full opener rule')
rep("""      assert.ok(css.includes('background:linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the sliver gradient is our cyan #22d3ee -> violet #8b5cf6');""",
    """      assert.ok(html.includes('<svg class="sd-edge-chev"'), 'the strip carries the centred chevron');""",
    '3924: chevron in the strip')
rep("""'the hit area is a 24px-wide full-height strip'""",
    """'the hit area is a 24px-wide short strip'""",
    '3927: hit-area message')

# --- 3936: overlap geometry follows the sized short strip ---
rep("""      assert.ok(js.includes('const bx1=8, by0=16, by1=innerHeight-16;'), 'the overlap strip is the sliver geometry: x 0-8, y 16..innerHeight-16');""",
    """      assert.ok(js.includes("const sh=(typeof edgeEl!=='undefined'&&edgeEl)?edgeEl.offsetHeight:Math.round(innerHeight*0.6);") && js.includes('const by0=Math.max(0,(innerHeight-sh)/2), by1=by0+sh;'), 'the overlap strip follows the short strip geometry: x 0-8, y centred on the sized height');""",
    '3936: short-strip overlap geometry')

# --- 4086/4087: Part C — short strip, no gradient ---
rep("""    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:calc(100vh - 32px'), 'the sliver is 8px wide, full height, in our gradient');""",
    """    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh'), 'the sliver is a short 8px strip (Repair 48)');""",
    '4086: short strip height')
rep("""    assert.ok(css.includes('background:linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'our colours, not the demo purple-pink palette');""",
    """    assert.ok(!css.includes('linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the blue gradient strip is gone; the background is File Explorer black-translucent (Repair 48)');""",
    '4087: gradient gone')

# --- 4402: resize re-sizes, then re-checks ---
rep("""    assert.ok(js.includes("addEventListener('resize',()=>{ edgeOverlapSync(); });"), 'viewport resize re-checks');""",
    """    assert.ok(js.includes("addEventListener('resize',()=>{ edgeSize(); edgeOverlapSync(); });"), 'viewport resize re-sizes the short strip and re-checks');""",
    '4402: resize re-sizes + re-checks')

# --- 4939/4946: nested groups + wider sidebar ---
rep("""    assert.ok(js.includes('db-ind5') && js.includes('db-ind6'), 'the tree has the deeper indents (Tables / Views / Functions / Relational Views)');""",
    """    assert.ok(js.includes('data-dbtoggle') && js.includes('dbCollapsed') && js.includes('class="db-group'), 'every parent node has a collapse chevron and the tree is nested groups (Tables / Views / Functions / Relational Views)');""",
    '4939: nested collapsible groups')
rep(""".db-side{width:200px;flex-shrink:0;display:flex;flex-direction:column;overflow:hidden;padding:12px;border-right:1px solid var(--border);background:rgba(35,38,51,.72)}""",
    """.db-side{width:332px;flex-shrink:0;display:flex;flex-direction:row;overflow:hidden;overflow-x:hidden;border-right:1px solid var(--border);background:rgba(35,38,51,.72)}""",
    '4946: sidebar 332px row layout')

# --- 4993/4995/4996/5000: Repair 47 test 8 — chevron, background, geometry ---
rep("""    assert.ok(html.includes('<div id="sd-edge" aria-hidden="true"></div>'), 'the opener is a plain div');""",
    """    assert.ok(html.includes('<div id="sd-edge" aria-hidden="true"><svg class="sd-edge-chev"'), 'the opener is a div with a centred chevron');""",
    '4993: opener div holds the chevron')
rep("""    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px'), 'the sliver is 8px wide, full height');""",
    """    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px'), 'the sliver is 8px wide, short strip');""",
    '4995: short strip message')
rep("""    assert.ok(css.includes('background:linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the sliver gradient is ours (cyan -> violet)');""",
    """    assert.ok(css.includes('background:rgba(35,38,51,.78)'), 'the sliver background is the File Explorer black-translucent value');""",
    '4996: File Explorer background')
rep("""    assert.ok(js.includes('const bx1=8, by0=16, by1=innerHeight-16;'), 'the overlap strip matches the sliver geometry');""",
    """    assert.ok(js.includes("const sh=(typeof edgeEl!=='undefined'&&edgeEl)?edgeEl.offsetHeight:Math.round(innerHeight*0.6);") && js.includes('const by0=Math.max(0,(innerHeight-sh)/2), by1=by0+sh;'), 'the overlap strip matches the short-strip geometry');""",
    '5000: short-strip geometry')

# --- new Repair 48 describe block (appended at the end of the file) ---
block = """
describe('Repair 48 — short dock opener + wider DB Studio sidebar + wider Project Hub panel', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');
  test('1. the opener is a short strip sized from the dock panel, black translucent, chevron centred', () => {
    assert.ok(js.includes('function edgeSize(){'), 'edgeSize exists');
    assert.ok(js.includes('let h=panel?panel.offsetHeight:0;'), 'edgeSize measures the dock panel');
    assert.ok(js.includes('if(!h||h<120) h=Math.round(innerHeight*0.6); else h=Math.max(120, h-24);'), 'edgeSize is panel height minus 24px, fallback 60vh');
    assert.ok(js.includes("addEventListener('resize',()=>{ edgeSize(); edgeOverlapSync(); });"), 'resize re-sizes the strip');
    assert.ok(js.includes('window._edgeSize=edgeSize;'), 'edgeSize is exposed for dock re-renders');
    assert.ok(css.includes('""" + FULL_RULE + """'), 'the strip is 8px wide, short (60vh fallback), flex-centred, File Explorer background');
    assert.ok(!css.includes('linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the blue gradient is gone from the opener');
    assert.ok(html.includes('<svg class="sd-edge-chev"'), 'the chevron svg is inside the strip');
    assert.ok(html.includes('stroke="#22d3ee"'), 'the chevron is our cyan');
    assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the strip');
    assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:24px;height:60vh'), 'the hit area is the same short height');
    assert.ok(js.includes("const sh=(typeof edgeEl!=='undefined'&&edgeEl)?edgeEl.offsetHeight:Math.round(innerHeight*0.6);"), 'the overlap test reads the sized strip height');
    assert.ok(js.includes('const by0=Math.max(0,(innerHeight-sh)/2), by1=by0+sh;'), 'the overlap strip is vertically centred on the sized height');
    assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the strip still hides when the dock is open');
    assert.ok(js.includes("edgeHit.addEventListener('pointerenter',()=>{ dockOpenNow(); });"), 'hover still opens the dock');
  });
  test('2. the DB Studio sidebar is wider, never scrolls on x, has the icon rail and collapsible groups', () => {
    assert.ok(css.includes('.db-side{width:332px;flex-shrink:0;display:flex;flex-direction:row;overflow:hidden;overflow-x:hidden;border-right:1px solid var(--border);background:rgba(35,38,51,.72)}'), 'the sidebar is 332px (the opened dock width), same translucent background');
    assert.ok(css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden}'), 'the tree scrolls vertically only');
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
"""
assert s.endswith('});\n'), 'unexpected file ending'
s += '\n' + block.lstrip('\n')
io.open(P, 'w', encoding='utf-8').write(s)
print('test: Repair 48 describe block appended')
