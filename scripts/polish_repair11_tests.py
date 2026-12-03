#!/usr/bin/env python3
"""Repair 11 tests: update the stale assertions to the Repair 11 state, then
append a Repair 11 describe. Repair 11 changed: Copilot is now named
ChatGPT and is OUT of the Start menu (A-Z list + Pinned Apps) but still a
taskbar dock app; the genie is a single-element clip-path funnel (no
strips); the wobble is a single-element velocity tilt/skew (no tiles);
maximize skips the animation when the window is already full-screen;
the side dock is a modern floating card with a header, search and rows.
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: anchor not unique/found ({n}): {old[:100]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched: {old[:70]!r}...")

T = "tests/test.js"

# --- 1. Aero no top bar (line 775): Copilot -> ChatGPT in the dock ---
patch(T, """    assert.ok(js.includes("['Copilot','copilot']"), 'Copilot lives in the taskbar dock as a normal app icon');""",
        """    assert.ok(js.includes("['ChatGPT','copilot']"), 'ChatGPT lives in the taskbar dock as a normal app icon');""")

# --- 2. drag is wobbly (line 1471): spring grid -> velocity tilt ---
patch(T, """    assert.ok(js.includes('function wobbleStep(m, dt)'), 'the drag runs on a Compiz spring grid, not a direct translate');
    assert.ok(js.includes('function wobbleBuildTiles(el)'), 'the window renders as tiles that bend with the springs while dragging');
    assert.ok(js.includes('const WOB_GRID = 4, WOB_MASS = 15, WOB_FRICTION = 3, WOB_K = 8'), 'the Compiz spring constants (MASS 15, friction 3, spring_k 8) settle it flat');""",
        """    assert.ok(js.includes('function wobbleFrame(el)') && js.includes('function wobbleStartDrag(el, sx, sy, ox, oy)'), 'the drag runs on a velocity-driven tilt, not a direct translate');
    assert.ok(js.includes(\"el.style.transform = 'translate3d(' + w.totalDx.toFixed(1) + 'px,' + w.totalDy.toFixed(1) + 'px,0) rotate('\"), 'the window tilts and skews as one layer while dragging — no tiles, no blocks');
    assert.ok(js.includes('const WOB_MAX_ROT = 6, WOB_MAX_SKEW = 3'), 'the tilt is capped (6 deg rotate, 3 deg skew) so it never looks broken');""")

# --- 3. Phase 4 Start launcher (line 2086): nine pinned -> eight, no ChatGPT ---
patch(T, """    assert.ok(js.includes("const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music','copilot']"), 'nine pinned apps (Copilot joined)');""",
        """    assert.ok(js.includes("const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music']"), 'eight pinned apps — ChatGPT is not pinned (user, 2026-12-04)');""")

# --- 4. hidden left RocketDock (line 2349): 18px tab -> 24px ---
patch(T, """    assert.ok(css.includes('#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 18px),-50%)'), 'the dock hides at the left edge showing a visible 18px tab (Repair 9 refinement)');""",
        """    assert.ok(css.includes('#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 24px),-50%)'), 'the dock hides at the left edge showing a visible 24px tab (Repair 11 minimal handle)');""")

# --- 5. Repair 7 dock (line 2386): 18px -> 24px, gap 10px -> 2px ---
patch(T, """    assert.ok(css.includes('translate(calc(-100% + 18px),-50%)'), 'the collapsed dock shows an 18px sliver (Repair 9 refinement)');""",
        """    assert.ok(css.includes('translate(calc(-100% + 24px),-50%)'), 'the collapsed dock shows a 24px sliver (Repair 11 minimal handle)');""")
patch(T, """    assert.ok(css.includes('#side-dock-items{display:flex;flex-direction:column;gap:10px'), 'dock items have room between them');""",
        """    assert.ok(css.includes('#side-dock-items{display:flex;flex-direction:column;gap:2px'), 'dock rows are packed tight (Repair 11 row layout)');""")

# --- 6. dock handle is a real element (line 2443): gradient border is gone ---
patch(T, """    assert.ok(css.includes('linear-gradient(180deg,#3584e4,#7c5cff) border-box'), 'the handle is rimmed in a blue-purple gradient border over glass (Repair 9)');""",
        """    assert.ok(!css.includes('linear-gradient(180deg,#3584e4,#7c5cff) border-box'), 'the loud gradient border is gone — the handle is a minimal glass pill (Repair 11)');
    assert.ok(css.includes('width:24px;height:72px'), 'the handle is a slim floating tab (Repair 11)');""")

# --- 7. genie minimize/restore (line 2464): strips -> clip-path ---
patch(T, """    assert.ok(js.includes('function genieBuildStrips(el)') && js.includes('function genieApplyStrips(built, g, rect, icon, p)'), 'the mesh renders as strips (transform-only), not a repainted clip-path');
    assert.ok(!js.includes('geniePoly') && !js.includes('clipPath=genie'), 'the Repair 8 clip-path genie is gone');""",
        """    assert.ok(js.includes('function genieClipPoly(g, rect, icon, p)') && js.includes('function genieRun(id, toMin)'), 'the funnel is a clip-path polygon on the window itself — one layer, no strips, no tearing (Repair 11)');
    assert.ok(!js.includes('geniePoly') && !js.includes('genieBuildStrips'), 'the Repair 8 clip-path genie and the Repair 9 strip genie are both gone');""")

# --- 8. wobbly drag spring grid (line 2471): grid -> tilt ---
patch(T, """    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleStep(m, dt)'), 'a 4x4 spring-grid model exists');
    assert.ok(js.includes('const WOB_GRID = 4, WOB_MASS = 15, WOB_FRICTION = 3, WOB_K = 8'), 'the Compiz constants (MASS 15, friction 3, spring_k 8)');
    assert.ok(js.includes('w.model.anchor.x += w.pendX'), 'only the anchor moves with the pointer; the springs drag the rest after it');
    assert.ok(js.includes('function wobbleBuildTiles(el)') && js.includes("transform = 'matrix('"), 'the window renders as tiles with an affine fit, transform-only');
    assert.ok(!js.includes('function wobbleState()') && !js.includes('function wobbleLoop') && !js.includes('const k=200, c=28'), 'the Repair 8 whole-window spring is gone');""",
        """    assert.ok(js.includes('function wobbleStartDrag(el, sx, sy, ox, oy)') && js.includes('function wobbleFrame(el)'), 'a velocity-driven tilt exists (Repair 11 — the spring grid read as blocks on the phone)');
    assert.ok(js.includes('const WOB_MAX_ROT = 6, WOB_MAX_SKEW = 3'), 'the tilt is capped so it never looks broken');
    assert.ok(js.includes('w.vx=(e.clientX - w.lastX)/dt'), 'the tilt is driven by the drag velocity');
    assert.ok(js.includes(\"el.style.transform = 'translate3d(' + w.totalDx.toFixed(1)\"), 'the window moves as one layer with a tilt+skew, transform-only');
    assert.ok(!js.includes('function wobbleState()') && !js.includes('function wobbleLoop') && !js.includes('const k=200, c=28'), 'the Repair 8 whole-window spring is gone');""")

# --- 9. dock redesign (line 2505): double chevron + gradient + glow + caption -> single chevron, minimal handle, header ---
patch(T, """    assert.ok(html.includes('<svg viewBox="0 0 14 14"'), 'the handle chevron is a crisp double-chevron SVG, not a text character');
    assert.ok(!html.includes('aria-hidden="true">›</div>'), 'the old text-chevron handle is gone');
    assert.ok(css.includes('width:18px;height:88px'), 'the handle is a larger, easier-to-hit capsule (Repair 9)');
    assert.ok(css.includes('linear-gradient(180deg,#3584e4,#7c5cff) border-box'), 'the handle is rimmed in a blue->purple gradient border');
    assert.ok(css.includes('@keyframes dockGlow'), 'the handle glow breathes gently');
    assert.ok(css.includes('#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}'), 'the chevron flips to point left when the dock is open');
    assert.ok(css.includes('.sd-cap{') && js.includes('<div class="sd-cap">Applications</div>'), 'the open dock has an Applications caption');
    assert.ok(css.includes('transition:transform .38s cubic-bezier(.34,1.25,.64,1)'), 'the dock slides out with a slight spring');""",
        """    assert.ok(html.includes('<svg viewBox="0 0 10 14"'), 'the handle chevron is a single crisp chevron SVG, not a text character (Repair 11)');
    assert.ok(!html.includes('aria-hidden="true">›</div>'), 'the old text-chevron handle is gone');
    assert.ok(css.includes('width:24px;height:72px'), 'the handle is a slim floating tab (Repair 11)');
    assert.ok(!css.includes('linear-gradient(180deg,#3584e4,#7c5cff) border-box'), 'no gradient border on the handle any more');
    assert.ok(!css.includes('@keyframes dockGlow'), 'no breathing glow any more — the handle is minimal');
    assert.ok(css.includes('#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}'), 'the chevron flips to point left when the dock is open');
    assert.ok(css.includes('#side-dock-panel{') && html.includes('id="side-dock-panel"'), 'the dock is a floating glass card (Repair 11)');
    assert.ok(css.includes('.sd-head{') && html.includes('class="sd-head"'), 'the panel has a header with the logo and a Desktop title');
    assert.ok(css.includes('transition:transform .38s cubic-bezier(.34,1.25,.64,1)'), 'the dock slides out with a slight spring');""")

# --- 10. Repair 9 genie three phases (line 2538): strips -> clip-path ---
patch(T, """    assert.ok(js.includes('const GENIE_ROWS = 11'), '10 mesh strips (Compiz default is 100; 10 is smooth in a browser and a third fewer layers)');
    assert.ok(css.includes('.genie-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}'), 'the strips live in a fixed overlay layer');
    assert.ok(css.includes('.genie-strip{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}'), 'each strip is transform-only (compositor, 60fps)');
    assert.ok(!js.includes('clipPath'), 'no clip-path anywhere in the genie path any more');""",
        """    assert.ok(js.includes('const GENIE_CLIP_ROWS = 20'), 'the funnel outline is sampled at 20 points per side — a fine, smooth curve (Repair 11)');
    assert.ok(js.includes('function genieClipPoly(g, rect, icon, p)'), 'the funnel is a clip-path polygon on the window itself');
    assert.ok(!js.includes('genieBuildStrips') && !css.includes('.genie-strip{'), 'no strips any more — the layers were what tore on the phone');
    assert.ok(js.includes("el.style.clipPath = genieClipPoly(g, rect, icon, cur)"), 'the clip-path is updated every frame from the Compiz geometry');
    assert.ok(js.includes("el.style.backdropFilter = 'none'"), 'the backdrop blur is off while the genie runs (it was re-rendered on every clip change)');""")

# --- 11. Repair 9 wobble spring grid (line 2545): grid -> tilt ---
patch(T, """    assert.ok(js.includes('const at = (gx, gy) => pts[gy * WOB_GRID + gx]'), 'the 4x4 grid is indexed like Compiz (wobbly.c)');
    assert.ok(js.includes('springs.push({a: at(gx - 1, gy), b: at(gx, gy), ox: cw, oy: 0})'), 'horizontal springs (modelInitSprings)');
    assert.ok(js.includes('springs.push({a: at(gx, gy - 1), b: at(gx, gy), ox: 0, oy: ch})'), 'vertical springs (modelInitSprings, no diagonals)');
    assert.ok(js.includes('const anchor = at(1, 0)'), 'the anchor is the top-middle point (modelSetTopAnchor, titlebar grab)');
    assert.ok(js.includes('m.steps += dt / 15'), 'substeps of 15ms (modelStep)');
    assert.ok(js.includes('p.fx -= WOB_FRICTION * p.vx'), 'friction damps the velocity (modelStepObject)');
    assert.ok(js.includes('p.vx += p.fx / WOB_MASS'), 'velocity integrates force / MASS (modelStepObject)');
    assert.ok(js.includes('function wobbleRestError(m)'), 'the settle waits until the grid is back at rest');
    assert.ok(css.includes('.wob-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}'), 'the tiles live in a fixed overlay layer');
    assert.ok(css.includes('.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}'), 'each tile is transform-only');""",
        """    assert.ok(js.includes('function wobbleStartDrag(el, sx, sy, ox, oy)') && js.includes('function wobbleFrame(el)'), 'the wobble is a velocity-driven tilt on one layer (Repair 11 — the grid read as blocks on the phone)');
    assert.ok(js.includes('w.vx *= 0.82; w.vy *= 0.82'), 'the velocity decays when the pointer stops, so the tilt eases back to flat');
    assert.ok(js.includes('const targetRot = clampN(w.vx * 5, -WOB_MAX_ROT, WOB_MAX_ROT)'), 'the rotation follows the horizontal velocity, capped');
    assert.ok(js.includes('const targetSk = clampN(w.vy * 2.5, -WOB_MAX_SKEW, WOB_MAX_SKEW)'), 'the skew follows the vertical velocity, capped');
    assert.ok(!js.includes('wobbleBuildTiles') && !css.includes('.wob-tile{'), 'no tiles any more — the layers were what tore on the phone');
    assert.ok(js.includes('function wobbleTeardown(el, commit)'), 'a mid-settle drag tears the tilt down and commits first, so it never jumps');""")

# --- 12. Repair 9b smoothness (line 2558): clones -> single element ---
patch(T, """    assert.ok(css.includes('.genie-strip .window,.wob-tile .window{backdrop-filter:none !important'), 'the clones drop the live backdrop blur (one blur per strip/tile, re-rendered every frame, is what stuttered the OS)');
    assert.ok(css.includes('background:rgba(35,38,51,.94) !important'), 'the clones use a solid glass background instead');
    assert.ok(css.includes('.genie-strip{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}'), 'strips are contained so the browser skips work outside the clip');
    assert.ok(css.includes('.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}'), 'tiles are contained the same way');
    assert.ok(js.includes('const GENIE_ROWS = 11'), 'fewer genie strips (10 instead of 15)');""",
        """    assert.ok(js.includes("el.style.backdropFilter = 'none'"), 'the genie turns the live backdrop blur off while it runs (one blur, re-rendered every frame, is what stuttered the OS)');
    assert.ok(!js.includes('genieBuildStrips') && !js.includes('wobbleBuildTiles'), 'there are no clones at all any more — one layer per animation (Repair 11)');
    assert.ok(js.includes('const GENIE_CLIP_ROWS = 20'), 'the funnel outline is a fine 20-point polygon, not 10 coarse strips');
    assert.ok(js.includes("el.style.willChange = 'transform, clip-path'"), 'the genie window is promoted to its own layer');""")

# --- 13. Repair 10 no tearing (line 2566): overlap -> no layers to tear ---
patch(T, """    assert.ok(js.includes("s.style.height = (stripH + 2) + 'px'"), 'each genie strip is 2px taller than its slice (1px overhang each side)');
    assert.ok(js.includes("s.style.top = (r.top + i * stripH - 1) + 'px'"), 'each strip starts 1px above its slice');
    assert.ok(js.includes("clip.style.marginTop = (-i * stripH + 1) + 'px'"), 'the strip clip is shifted back so the content stays aligned');
    assert.ok(js.includes("t.style.width = (tw + 2) + 'px'"), 'each wobble tile is 2px wider than its cell');
    assert.ok(js.includes("t.style.height = (th + 2) + 'px'"), 'each wobble tile is 2px taller than its cell');
    assert.ok(js.includes("clip.style.marginLeft = (-gx * tw + 1) + 'px'"), 'the tile clip is shifted back horizontally');""",
        """    assert.ok(!js.includes('genieBuildStrips') && !js.includes('wobbleBuildTiles'), 'there are no strips or tiles left to tear — each animation is one layer (Repair 11)');
    assert.ok(js.includes('function genieClipPoly(g, rect, icon, p)'), 'the genie funnel is a single clip-path polygon, so there is no seam to open');
    assert.ok(js.includes("rotate(' + w.rot.toFixed(2) + 'deg) skewX('"), 'the wobble is a single transform, so there is no seam to open');""")

# --- 14. Repair 9 maximize compositor-only (line 2591): scope the rotate check to toggleMaxSpring ---
patch(T, """    const fn = js.slice(js.indexOf('function toggleMaxSpring'));
    assert.ok(!fn.includes('rotate('), 'no rotation in the maximize keyframes (a rotated layer is re-rasterized every frame)');""",
        """    const fn = js.slice(js.indexOf('function toggleMaxSpring'), js.indexOf('function toggleMaxSpring') + js.slice(js.indexOf('function toggleMaxSpring')).indexOf('\\nfunction ', 1));
    assert.ok(!fn.includes('rotate('), 'no rotation in the maximize keyframes (a rotated layer is re-rasterized every frame)');""")

# --- 15. taskbar Copilot test: rename + out of the Start menu ---
patch(T, """    assert.ok(js.includes("copilot:'copilot'"), 'the dock icon map has Copilot');
    assert.ok(js.includes("['Copilot','copilot']"), 'Copilot is in the taskbar dock');
    assert.ok(js.includes("['Copilot','copilot','copilot']"), 'Copilot is in the app list (app grid + Ctrl+K)');
    assert.ok(js.includes("const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music','copilot']"), 'Copilot is pinned in Start');
    assert.ok(js.includes("if(id==='copilot'){ hideCcPanel(); return toggleCopilot(); }"), 'route(copilot) opens the Copilot popover');""",
        """    assert.ok(js.includes("copilot:'copilot'"), 'the dock icon map has ChatGPT');
    assert.ok(js.includes("['ChatGPT','copilot']"), 'ChatGPT is in the taskbar dock');
    assert.ok(!js.includes("['ChatGPT','copilot','copilot']"), 'ChatGPT is NOT in the Start menu app list any more (user, 2026-12-04)');
    assert.ok(js.includes("const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music']"), 'ChatGPT is NOT pinned in Start (user, 2026-12-04)');
    assert.ok(js.includes("if(id==='copilot'){ hideCcPanel(); return toggleCopilot(); }"), 'route(copilot) still opens the ChatGPT popover from the dock');""")

# --- 16. dock refinement (line 2600): 18px + gradient + double chevron + glow -> 24px minimal ---
patch(T, """    assert.ok(css.includes('translate(calc(-100% + 18px),-50%)'), 'the collapsed dock shows an 18px tab');
    assert.ok(css.includes('linear-gradient(rgba(35,38,51,.78),rgba(35,38,51,.78)) padding-box'), 'the handle fill is glass (padding-box) under the gradient border');
    assert.ok(html.includes('<path d="M3 2l4 5-4 5"/><path d="M8 2l4 5-4 5"/>'), 'the chevron is a double chevron');
    assert.ok(css.includes('animation:dockGlow 3.2s ease-in-out infinite'), 'the glow breathes slowly');
    assert.ok(css.includes('inset 0 1px 0 rgba(255,255,255,.1)'), 'the open panel has a soft top highlight');
    assert.ok(!css.includes('#side-dock-handle::before'), 'the old 2px accent line is gone (the gradient border replaces it)');""",
        """    assert.ok(css.includes('translate(calc(-100% + 24px),-50%)'), 'the collapsed dock shows a 24px tab (Repair 11)');
    assert.ok(!css.includes('linear-gradient(rgba(35,38,51,.78),rgba(35,38,51,.78)) padding-box'), 'no gradient-border fill any more — the handle is a minimal glass pill');
    assert.ok(html.includes('<path d="M2 2l5 5-5 5"/>'), 'the chevron is a single chevron (Repair 11)');
    assert.ok(!css.includes('animation:dockGlow'), 'no breathing glow any more');
    assert.ok(css.includes('inset 0 1px 0 rgba(255,255,255,.1)'), 'the open panel has a soft top highlight');
    assert.ok(!css.includes('#side-dock-handle::before'), 'the old 2px accent line is gone');""")

print("polish_repair11_tests: updates ok")
