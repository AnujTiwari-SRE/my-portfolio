"""Repair 52 patch 3/6: tests/test.js — update every assertion pinned to the
mountains default / the 8px short strip / the Repair 50 deploy run (all are
deliberate behaviour changes, not regressions), and add the Repair 52 block."""
import io

def patch(path, pairs):
    with io.open(path, encoding='utf-8') as f:
        s = f.read()
    for old, new, count in pairs:
        n = s.count(old)
        assert n == count, '%s: expected %d x %r, found %d' % (path, count, old[:70], n)
        s = s.replace(old, new)
    with io.open(path, 'w', encoding='utf-8') as f:
        f.write(s)
    print('patched', path)

patch('tests/test.js', [
    # ---- preload: the default wallpaper is moonlit now (2 occurrences) ----
    (r'''rel="preload" as="image" href="assets/bg-mountains.jpg"''',
     r'''rel="preload" as="image" href="assets/bg-moonlit.jpg"''', 2),
    # ---- hit-area assertion (3 identical lines: R7b, R8, modern floating card) ----
    (r"""assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:24px'), 'the sliver hit area is a 24px-wide short strip on the left edge (Repair 48)');""",
     r"""assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px'), 'the bump hit area is 46x210 on the left edge (Repair 52)');""", 3),
    # ---- R7 dock test: message only ----
    (r"""'a real sliver element (not a pseudo-element) marks the hidden dock (Repair 47: 8px sliver)'""",
     r"""'a real curved-bump element (not a pseudo-element) marks the hidden dock (Repair 52: curved bump)'""", 1),
    # ---- R7b dock handle test ----
    (r"""assert.ok(html.includes('id="sd-edge"') && html.includes('id="sd-edge-hit"'), 'the sliver and its hit area exist in the markup (Repair 47)');""",
     r"""assert.ok(html.includes('id="sd-edge"') && html.includes('id="sd-edge-hit"'), 'the bump and its hit area exist in the markup (Repair 52)');""", 1),
    (r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px'), 'the sliver sits on the left edge of the screen, short strip (Repair 48)');""",
     r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39'), 'the bump is a full-height svg on the left edge (Repair 52)');""", 1),
    # ---- R8 dock redesign test ----
    (r"""assert.ok(html.includes('<div id="sd-edge"'), 'the opener is an 8px sliver div, not a text character (Repair 47)');""",
     r"""assert.ok(html.includes('<svg id="sd-edge"'), 'the opener is a curved svg bump, not a text character (Repair 52)');""", 1),
    (r"""assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'the sliver has no glow (Repair 48) — the accent cyan is only the chevron and the focus ring');""",
     r"""assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'the bump has no glow (Repair 52) — the accent cyan is only the chevron and the focus ring');""", 1),
    # ---- R9 dock refinement test ----
    (r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:39;background:rgba(35,38,51,.78)') && !html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-fill"') && !html.includes('id="sd-edge-line"'), 'the opener is a short 8px strip in the File Explorer black-translucent background, no svg bump (Repair 48)');""",
     r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39') && html.includes('id="sd-edge-fill"') && !html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-line"'), 'the opener is a curved svg bump filled File Explorer black-translucent, no gradient line (Repair 52)');""", 1),
    (r"""assert.ok(html.includes('<svg class="sd-edge-chev"') && html.includes('stroke="#22d3ee"'), 'the short strip has a cyan chevron in its centre (Repair 48)');""",
     r"""assert.ok(html.includes('class="sd-edge-chev"') && html.includes('stroke="#22d3ee"'), 'the bump has a cyan chevron at its tip (Repair 52)');""", 1),
    # ---- R11h message tweak ----
    (r"""'the old handle and its curved bar are gone; the bump has no text labels (Repair 34)'""",
     r"""'the old handle is gone; the bump has no text labels (Repair 52)'""", 1),
    # ---- "Mountains wallpaper is the default" test (line ~595) ----
    (r"""test('Mountains wallpaper is the default background; Itachi still served from KV as image chunks', () => {""",
     r"""test('Moonlit wallpaper is the default background; Itachi still served from KV as image chunks', () => {""", 1),
    (r"""assert.ok(js.includes("const BG_DEFAULTS={style:'mountains'"), 'Mountains must be the default background style (Repair 13)');""",
     r"""assert.ok(js.includes("const BG_DEFAULTS={style:'moonlit'"), 'Moonlit must be the default background style (Repair 52)');""", 1),
    (r"""assert.ok(js.includes('<option value="mountains">Mountains — lake sunset (default)</option>'), 'Settings must offer Mountains first, marked default');""",
     r"""assert.ok(js.includes('<option value="moonlit">Moonlit Mountains — blossom tree (default)</option>'), 'Settings must offer Moonlit first, marked default');""", 1),
    # ---- v23 wallpaper tests ----
    (r"""test('the 9 photo backgrounds exist; Mountains is the default', () => {""",
     r"""test('the 10 photo backgrounds exist; Moonlit is the default', () => {""", 1),
    (r"""assert.ok(js.includes("const BG_DEFAULTS={style:'mountains'"), 'mountains is the default background');""",
     r"""assert.ok(js.includes("const BG_DEFAULTS={style:'moonlit'"), 'moonlit is the default background');""", 1),
    (r"""assert.ok(js.includes("const BG_LABELS={mountains:'Mountains — lake sunset',valley:'Valley — sunset road',aurora:'Aurora — glass waves',assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper'"), 'the 9 photo backgrounds are labelled');""",
     r"""assert.ok(js.includes("const BG_LABELS={moonlit:'Moonlit Mountains — blossom tree',mountains:'Mountains — lake sunset',valley:'Valley — sunset road',aurora:'Aurora — glass waves',assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper'"), 'the 10 photo backgrounds are labelled');""", 1),
    (r"""assert.ok(js.includes("const BG_ORDER=['mountains','valley','aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];"), 'one shared wallpaper cycle order (9 photos + 4 live wallpapers, mountains first)');""",
     r"""assert.ok(js.includes("const BG_ORDER=['moonlit','mountains','valley','aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];"), 'one shared wallpaper cycle order (10 photos + 4 live wallpapers, moonlit first)');""", 1),
    (r"""test('Settings offers the 9 photos; Emblem and Rain controls are gone', () => {""",
     r"""test('Settings offers the 10 photos; Emblem and Rain controls are gone', () => {""", 1),
    (r"""assert.ok(js.includes('value="mountains">Mountains — lake sunset (default)'), 'Settings lists the mountains first (the new default)');""",
     r"""assert.ok(js.includes('value="moonlit">Moonlit Mountains — blossom tree (default)'), 'Settings lists moonlit first (the new default)');""", 1),
    # ---- Step 3 wallpaper switcher test: full BG_ORDER string ----
    (r"""assert.ok(js.includes("const BG_ORDER=['mountains','valley','aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];"), 'single cycle order incl. videos (mountains + valley first)');""",
     r"""assert.ok(js.includes("const BG_ORDER=['moonlit','mountains','valley','aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];"), 'single cycle order incl. videos (moonlit first)');""", 1),
    # ---- R13 wallpaper test ----
    (r"""test('wallpapers: mountains is the default, valley is added, both files ship under 500KB', () => {""",
     r"""test('wallpapers: moonlit is the default, mountains + valley kept, files ship under 500KB', () => {""", 1),
    (r"""assert.ok(js.includes("const BG_DEFAULTS={style:'mountains'"), 'mountains is the default background style');""",
     r"""assert.ok(js.includes("const BG_DEFAULTS={style:'moonlit'"), 'moonlit is the default background style');""", 1),
    (r"""assert.ok(js.includes("mountains:'Mountains — lake sunset'") && js.includes("valley:'Valley — sunset road'"), 'both new wallpapers are labelled');""",
     r"""assert.ok(js.includes("moonlit:'Moonlit Mountains — blossom tree'") && js.includes("mountains:'Mountains — lake sunset'") && js.includes("valley:'Valley — sunset road'"), 'moonlit, mountains and valley are labelled');""", 1),
    (r"""assert.ok(js.includes("const BG_ORDER=['mountains','valley','aurora'"), 'mountains first, valley second in the cycle order');""",
     r"""assert.ok(js.includes("const BG_ORDER=['moonlit','mountains','valley','aurora'"), 'moonlit first, mountains second in the cycle order');""", 1),
    (r"""assert.ok(js.includes("['mountains','valley','aurora','assassin','hacker','anime','skull','mystic'].includes(s)"), 'both new styles resolve to their assets/ files');""",
     r"""assert.ok(js.includes("['moonlit','mountains','valley','aurora','assassin','hacker','anime','skull','mystic'].includes(s)"), 'moonlit and the older styles resolve to their assets/ files');""", 1),
    (r"""assert.ok(css.includes('body[data-bg="mountains"]{background:#0d1526 url(/assets/bg-mountains.jpg)') && css.includes('body[data-bg="valley"]{background:#0d1526 url(/assets/bg-valley.jpg)'), 'CSS background rules exist for both');""",
     r"""assert.ok(css.includes('body[data-bg="moonlit"]{background:#0d1526 url(/assets/bg-moonlit.jpg)') && css.includes('body[data-bg="mountains"]{background:#0d1526 url(/assets/bg-mountains.jpg)') && css.includes('body[data-bg="valley"]{background:#0d1526 url(/assets/bg-valley.jpg)'), 'CSS background rules exist for all three');""", 1),
    (r"""for (const f of ['public/assets/bg-mountains.jpg', 'public/assets/bg-valley.jpg']) {""",
     r"""for (const f of ['public/assets/bg-moonlit.jpg', 'public/assets/bg-mountains.jpg', 'public/assets/bg-valley.jpg']) {""", 1),
    (r"""assert.ok(js.includes('<option value="mountains">Mountains — lake sunset (default)</option>') && js.includes('<option value="valley">Valley — sunset road</option>'), 'Settings offers both new wallpapers, mountains marked default');""",
     r"""assert.ok(js.includes('<option value="moonlit">Moonlit Mountains — blossom tree (default)</option>') && js.includes('<option value="mountains">Mountains — lake sunset</option>') && js.includes('<option value="valley">Valley — sunset road</option>'), 'Settings offers the new wallpaper first, marked default');""", 1),
    # ---- R28/R32 dock opener test ----
    (r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px') && css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:24px'), 'the opener is the 8px sliver with a 24px hit area (Repair 47)');""",
     r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%') && css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px'), 'the opener is the curved bump with a 46x210 hit area (Repair 52)');""", 1),
    (r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh'), 'the sliver is a short 8px strip (60vh fallback, JS sizes it to the dock panel), pointer-events none (Repair 48)');""",
     r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39'), 'the bump is a full-height svg container, pointer-events none (Repair 52)');""", 1),
    (r"""assert.ok(html.includes('<svg class="sd-edge-chev"'), 'the strip carries the centred chevron (Repair 48)');""",
     r"""assert.ok(html.includes('class="sd-edge-chev"') && html.includes('stroke="#22d3ee"'), 'the bump carries the cyan chevron at its tip (Repair 52)');""", 1),
    # ---- R34+47 describe: comment + title + both tests ----
    (r"""  // ------------------------------------------------ Repair round 34 (2026-12-04) — the liquid
  // edge bump was REPLACED by the 8px sliver in Repair 47 (2026-12-05).""",
     r"""  // ------------------------------------------------ Repair round 34 (2026-12-04) — the liquid
  // edge bump was replaced by the 8px sliver in Repair 47 (2026-12-05),
  // then restored as a STATIC curve in Repair 52 (2026-12-06).""", 1),
    (r"""describe('Repair round 34 + Repair 47: the dock opener (liquid bump replaced by the 8px sliver)', ()=>{""",
     r"""describe('Repair round 34 + Repair 52: the dock opener (curved bump back, static, translucent black)', ()=>{""", 1),
    (r"""test('the sliver markup is a plain div, in our gradient (Repair 47)', ()=>{""",
     r"""test('the curved bump markup is an svg, no gradient (Repair 52)', ()=>{""", 1),
    (r"""assert.ok(html.includes('<div id="sd-edge" aria-hidden="true"><svg class="sd-edge-chev"'), 'the opener is a div holding a chevron svg, not an svg bump');""",
     r"""assert.ok(html.includes('<svg id="sd-edge" aria-hidden="true"><path id="sd-edge-fill"'), 'the opener is an svg bump with a fill path');""", 1),
    (r"""assert.ok(!html.includes('<svg id="sd-edge"') && !html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-fill"') && !html.includes('id="sd-edge-line"') && !html.includes('id="sd-edge-cv"'), 'no svg bump, no gradient def, no fill/line elements (the chevron is a class, not an id)');""",
     r"""assert.ok(html.includes('id="sd-edge-fill"') && html.includes('id="sd-edge-cv"') && !html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-line"'), 'fill + chevron paths present, no gradient def, no gradient line');""", 1),
    (r"""test('the sliver styles hide it when the dock is open (Repair 47)', ()=>{""",
     r"""test('the bump styles hide it when the dock is open (Repair 52)', ()=>{""", 1),
    (r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:39;background:rgba(35,38,51,.78)'), 'the sliver is a short 8px strip in the File Explorer background, chevron centred by flex');""",
     r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39') && html.includes('fill="rgba(35,38,51,.78)"'), 'the bump is a full-height svg filled File Explorer black-translucent');""", 1),
    (r"""assert.ok(html.includes('<svg class="sd-edge-chev"'), 'the strip carries the centred chevron');""",
     r"""assert.ok(html.includes('class="sd-edge-chev"'), 'the bump carries the centred chevron');""", 1),
    (r"""assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'the sliver has no glow');""",
     r"""assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'the bump has no glow');""", 1),
    (r"""assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:24px'), 'the hit area is a 24px-wide short strip');""",
     r"""assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px'), 'the hit area is 46x210');""", 1),
    # ---- "no spring physics" test (edgeDraw now exists — but static) ----
    (r"""test('the sliver has no spring physics and no drag — hover/click opens the dock (Repair 47)', ()=>{""",
     r"""test('the bump has no spring physics and no drag — hover/click opens the dock (Repair 52)', ()=>{""", 1),
    (r"""      assert.ok(!js.includes('const EDGE_REST=32, EDGE_HOVER=44, EDGE_ARM=55;'), 'the spring constants are gone');
      assert.ok(!js.includes('function edgeDraw()') && !js.includes('function edgeTick(t)') && !js.includes('function edgeKick()') && !js.includes('edgeDrag'), 'no draw/tick/kick/drag — no animation loop, no per-frame work');""",
     r"""      assert.ok(!js.includes('const EDGE_REST=32, EDGE_HOVER=44, EDGE_ARM=55;') && js.includes('const EDGE_D=28;'), 'the spring constants are gone; only the fixed 28px bump depth remains');
      assert.ok(js.includes('function edgeDraw(){') && !js.includes('function edgeTick(t)') && !js.includes('function edgeKick()') && !js.includes('edgeDrag'), 'edgeDraw exists but is static — no tick/kick/drag, no animation loop, no per-frame work');""", 1),
    (r"""assert.ok(js.includes('function edgeHide(v){ if(edgeEl) edgeEl.style.opacity='), 'edgeHide sets the sliver opacity directly');""",
     r"""assert.ok(js.includes('function edgeHide(v){ if(edgeEl) edgeEl.style.opacity='), 'edgeHide sets the bump opacity directly');""", 1),
    (r"""assert.ok(js.includes("const sh=(typeof edgeEl!=='undefined'&&edgeEl)?edgeEl.offsetHeight:Math.round(innerHeight*0.6);") && js.includes('const by0=Math.max(0,(innerHeight-sh)/2), by1=by0+sh;'), 'the overlap strip follows the short strip geometry: x 0-8, y centred on the sized height');""",
     r"""assert.ok(js.includes('const bx1=EDGE_D;') && js.includes('const by0=Math.max(0,(innerHeight/2)-(100+EDGE_D*.5)), by1=(innerHeight/2)+(100+EDGE_D*.5);'), 'the overlap strip follows the curve geometry: x 0-28, y centred ±114px');""", 1),
    (r"""assert.ok(js.includes('edgeDockOpen=open; edgeSync();'), 'dockSetOpen hides/shows the sliver from every open/close path (via edgeSync, which also hides it on overlap — Repair 41)');""",
     r"""assert.ok(js.includes('edgeDockOpen=open; edgeSync();'), 'dockSetOpen hides/shows the bump from every open/close path (via edgeSync, which also hides it on overlap — Repair 41)');""", 1),
    (r"""assert.ok(js.includes("edgeHit.addEventListener('pointerenter',()=>{ dockOpenNow(); });"), 'hover on the sliver still opens the dock');""",
     r"""assert.ok(js.includes("edgeHit.addEventListener('pointerenter',()=>{ dockOpenNow(); });"), 'hover on the bump still opens the dock');""", 2),
    (r"""assert.ok(js.includes("edgeHit.addEventListener('click',()=>{ dockOpenNow(); });"), 'a click on the sliver opens the dock too');""",
     r"""assert.ok(js.includes("edgeHit.addEventListener('click',()=>{ dockOpenNow(); });"), 'a click on the bump opens the dock too');""", 1),
    (r"""assert.ok(js.includes('edgeOverlapSync();'), 'the sliver is synced once at startup');""",
     r"""assert.ok(js.includes('edgeOverlapSync();'), 'the bump is synced once at startup');""", 1),
    # ---- Part C tests ----
    (r"""test('Part C: the opener is the 8px sliver (Repair 47 replaces the NEW demo curve)', ()=>{""",
     r"""test('Part C: the opener is the curved bump again (Repair 52 restores the Repair 34 shape, static)', ()=>{""", 1),
    (r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh'), 'the sliver is a short 8px strip (Repair 48)');""",
     r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%'), 'the bump is a full-height svg (Repair 52)');""", 1),
    (r"""assert.ok(!css.includes('linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the blue gradient strip is gone; the background is File Explorer black-translucent (Repair 48)');""",
     r"""assert.ok(!css.includes('linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the blue gradient is gone; the fill is File Explorer black-translucent (Repair 52)');""", 1),
    (r"""assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the sliver');""",
     r"""assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the bump');""", 2),
    (r"""'a tap outside the dock (and outside the sliver) closes it'""",
     r"""'a tap outside the dock (and outside the bump) closes it'""", 1),
    (r"""assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the sliver still hides when the dock is open');""",
     r"""assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the bump still hides when the dock is open');""", 1),
    # ---- R41 sync test: resize listener ----
    (r"""assert.ok(js.includes("addEventListener('resize',()=>{ edgeSize(); edgeOverlapSync(); });"), 'viewport resize re-sizes the short strip and re-checks');""",
     r"""assert.ok(js.includes("addEventListener('resize',()=>{ edgeDraw(); edgeOverlapSync(); });"), 'viewport resize re-draws the static curve and re-checks');""", 1),
    # ---- R47 test 8 ----
    (r"""test('8. the dock opener is an 8px sliver in our gradient, no glow, no grip, and it hides on overlap', () => {""",
     r"""test('8. the dock opener is the curved bump again (Repair 52), no glow, no grip, and it hides on overlap', () => {""", 1),
    (r"""assert.ok(html.includes('<div id="sd-edge" aria-hidden="true"><svg class="sd-edge-chev"'), 'the opener is a div with a centred chevron');""",
     r"""assert.ok(html.includes('<svg id="sd-edge" aria-hidden="true"><path id="sd-edge-fill"'), 'the opener is an svg bump with a fill path');""", 1),
    (r"""assert.ok(!html.includes('<svg id="sd-edge"'), 'the svg bump is gone');""",
     r"""assert.ok(html.includes('id="sd-edge-fill"') && !html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-line"'), 'the fill path is back, still no gradient def or line');""", 1),
    (r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px'), 'the sliver is 8px wide, short strip');""",
     r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%'), 'the bump is a full-height svg');""", 1),
    (r"""assert.ok(css.includes('background:rgba(35,38,51,.78)'), 'the sliver background is the File Explorer black-translucent value');""",
     r"""assert.ok(html.includes('fill="rgba(35,38,51,.78)"'), 'the bump fill is the File Explorer black-translucent value');""", 1),
    (r"""assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the sliver hides when the dock is open');""",
     r"""assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the bump hides when the dock is open');""", 1),
    (r"""assert.ok(js.includes("const sh=(typeof edgeEl!=='undefined'&&edgeEl)?edgeEl.offsetHeight:Math.round(innerHeight*0.6);") && js.includes('const by0=Math.max(0,(innerHeight-sh)/2), by1=by0+sh;'), 'the overlap strip matches the short-strip geometry');""",
     r"""assert.ok(js.includes('const bx1=EDGE_D;') && js.includes('const by0=Math.max(0,(innerHeight/2)-(100+EDGE_D*.5)), by1=(innerHeight/2)+(100+EDGE_D*.5);'), 'the overlap strip matches the curve geometry');""", 1),
    # ---- R48 test 1 ----
    (r"""test('1. the opener is a short strip sized from the dock panel, black translucent, chevron centred', () => {""",
     r"""test('1. the opener is the curved bump again (Repair 52), black translucent, chevron at the tip', () => {""", 1),
    (r"""assert.ok(js.includes('function edgeSize(){'), 'edgeSize exists');""",
     r"""assert.ok(js.includes('function edgeDraw(){'), 'edgeDraw exists (Repair 52: static curve, no sizing)');""", 1),
    (r"""assert.ok(js.includes('let h=panel?panel.offsetHeight:0;'), 'edgeSize measures the dock panel');""",
     r"""assert.ok(js.includes("const p='M0 '+t+' C0 '"), 'edgeDraw builds the Repair 34 cubic-bezier bump path');""", 1),
    (r"""assert.ok(js.includes('if(!h||h<120) h=Math.round(innerHeight*0.6); else h=Math.max(120, h-24);'), 'edgeSize is panel height minus 24px, fallback 60vh');""",
     r"""assert.ok(js.includes("if(fill) fill.setAttribute('d',p+'Z');"), 'the fill path is the closed bump shape');""", 1),
    (r"""assert.ok(js.includes("addEventListener('resize',()=>{ edgeSize(); edgeOverlapSync(); });"), 'resize re-sizes the strip');""",
     r"""assert.ok(js.includes("addEventListener('resize',()=>{ edgeDraw(); edgeOverlapSync(); });"), 'resize re-draws the static curve');""", 1),
    (r"""assert.ok(js.includes('window._edgeSize=edgeSize;'), 'edgeSize is exposed for dock re-renders');""",
     r"""assert.ok(!js.includes('function edgeSize(){') && !js.includes('window._edgeSize'), 'edgeSize is gone — the fixed curve needs no sizing');""", 1),
    (r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:39;background:rgba(35,38,51,.78)'), 'the strip is 8px wide, short (60vh fallback), flex-centred, File Explorer background');""",
     r"""assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39'), 'the bump is a full-height svg container, File Explorer background');""", 1),
    (r"""assert.ok(html.includes('<svg class="sd-edge-chev"'), 'the chevron svg is inside the strip');""",
     r"""assert.ok(html.includes('class="sd-edge-chev"'), 'the chevron path is inside the bump svg');""", 1),
    (r"""assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the strip');""",
     r"""assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the bump');""", 1),
    (r"""assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:24px;height:60vh'), 'the hit area is the same short height');""",
     r"""assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px'), 'the hit area is 46x210');""", 1),
    (r"""assert.ok(js.includes("const sh=(typeof edgeEl!=='undefined'&&edgeEl)?edgeEl.offsetHeight:Math.round(innerHeight*0.6);"), 'the overlap test reads the sized strip height');""",
     r"""assert.ok(js.includes('const bx1=EDGE_D;'), 'the overlap test uses the 28px bump depth');""", 1),
    (r"""assert.ok(js.includes('const by0=Math.max(0,(innerHeight-sh)/2), by1=by0+sh;'), 'the overlap strip is vertically centred on the sized height');""",
     r"""assert.ok(js.includes('const by0=Math.max(0,(innerHeight/2)-(100+EDGE_D*.5)), by1=(innerHeight/2)+(100+EDGE_D*.5);'), 'the overlap strip is the curve extent (viewport centre ±114px)');""", 1),
    (r"""assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the strip still hides when the dock is open');""",
     r"""assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the bump still hides when the dock is open');""", 1),
    # ---- deploy strings (2 occurrences each: R46r test + R51-era test) ----
    (r"""assert.ok(js.includes('47607503952'), 'CI/CD names the real last deploy run (Repair 50)');""",
     r"""assert.ok(js.includes('47622979263'), 'CI/CD names the real last deploy run (Repair 51)');""", 1),
    (r"""assert.ok(js.includes('https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47607503952'), 'the run link is the real GitHub Actions run');""",
     r"""assert.ok(js.includes('https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47622979263'), 'the run link is the real GitHub Actions run');""", 1),
])

# ---- append the Repair 52 describe block at the end of the file ----
BLOCK = r"""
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
    assert.ok(js.includes('<option value="moonlit">Moonlit Mountains — blossom tree (default)</option>'), 'Settings offers moonlit first, marked default');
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
  test('4. the deploy labels name Repair 51', () => {
    assert.ok(js.includes('47622979263'), 'Feeds + CI/CD name the Repair 51 deploy run');
    assert.ok(js.includes('Latest deploy — Repair 51 is live'), 'the Feeds card names Repair 51');
    assert.ok(js.includes('Last known deploy: <b>Repair 51</b>'), 'the Project Hub CI/CD tab names Repair 51');
  });
});
"""
with io.open('tests/test.js', encoding='utf-8') as f:
    s = f.read()
assert 'Repair 52 — Moonlit Mountains' not in s, 'R52 block already appended'
with io.open('tests/test.js', 'a', encoding='utf-8') as f:
    f.write(BLOCK)
print('appended Repair 52 describe block')
print('Repair 52 patch 3 done')
