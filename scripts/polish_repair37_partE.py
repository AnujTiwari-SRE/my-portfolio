#!/usr/bin/env python3
"""Repair 37 Part E: collapsed Dynamic Island +8px on every breakpoint, and the
toast sits below the island in BOTH states (open and closed).
Applies the js/app.js, css/styles.css and tests/test.js changes.
Verifies every replacement count. Run: python3 scripts/polish_repair37_partE.py
"""
import io, sys

def rep(path, old, new, expect=1):
    s = io.open(path, encoding='utf-8').read()
    n = s.count(old)
    if n != expect:
        print('FAIL %s: expected %d of %r, found %d' % (path, expect, old[:70], n))
        sys.exit(1)
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new))
    print('ok %s: %r' % (path, old[:60].replace('\n', ' ')))

JS = 'js/app.js'
CSS = 'css/styles.css'
T = 'tests/test.js'

# ---------- js: collapsed pill 40/36/32 -> 48/44/40 ----------
rep(JS,
"function islClosedH(){ if(window.matchMedia('(max-width:479px)').matches) return 32; if(window.matchMedia('(max-width:1199px)').matches) return 36; return 40; }",
"function islClosedH(){ if(window.matchMedia('(max-width:479px)').matches) return 40; if(window.matchMedia('(max-width:1199px)').matches) return 44; return 48; }")

# ---------- js: positionToasts always sets the top (open AND closed) ----------
rep(JS,
"function positionToasts(){\n  const box=document.getElementById('toasts'); if(!box) return;\n  const isl=document.getElementById('dyn-island');\n  if(isl && ISL_OPEN && ISL_ACT[ISL_CUR]){ box.style.top=(isl.offsetTop+islClosedH()+ISL_ACT[ISL_CUR].h+12)+'px'; } else { box.style.top=''; }\n}",
"function positionToasts(){\n  const box=document.getElementById('toasts'); if(!box) return;\n  const isl=document.getElementById('dyn-island'); if(!isl) return;\n  const h=ISL_OPEN && ISL_ACT[ISL_CUR] ? islClosedH()+ISL_ACT[ISL_CUR].h : islClosedH();\n  box.style.top=(isl.offsetTop+h+12)+'px';\n}")
rep(JS,
"/* Repair 37: #toasts sits at a fixed top that clears the COLLAPSED island but overlaps the EXPANDED island body (the music pane reaches ~250px). When the island is open, push the toasts below its bottom; when closed, clear the inline top so the CSS default applies. */",
"/* Repair 37 (Part E): #toasts sits at a fixed top that clears the COLLAPSED island but overlaps the EXPANDED island body. Always set the toast top from the island's bottom + 12px, open or closed, so the toast sits below the taller collapsed pill too. The CSS default tops are only the fallback when the island element is absent. */")

# ---------- css: collapsed heights +8px ----------
rep(CSS,
"max-width:92vw;height:40px;background:rgba(35,38,51,.72)",
"max-width:92vw;height:48px;background:rgba(35,38,51,.72)")
rep(CSS,
"#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;gap:10px;padding:0 12px 0 18px}",
"#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:48px;display:flex;align-items:center;gap:10px;padding:0 12px 0 18px}")
rep(CSS,
"#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:10px 20px 22px;",
"#dyn-island .di-body{position:absolute;left:0;right:0;top:48px;padding:10px 20px 22px;")
rep(CSS,
"@media (max-width:1199px){ #dyn-island{min-width:240px;height:36px;top:9px} #toasts{top:60px} }",
"@media (max-width:1199px){ #dyn-island{min-width:240px;height:44px;top:9px} #toasts{top:60px} }")
rep(CSS,
"#dyn-island{min-width:0;width:min(220px,72vw);height:32px;top:8px",
"#dyn-island{min-width:0;width:min(220px,72vw);height:40px;top:8px")

# ---------- tests: update the old height assertions ----------
rep(T,
"@media (max-width:1199px){ #dyn-island{min-width:240px;height:36px;top:9px} #toasts{top:60px} }",
"@media (max-width:1199px){ #dyn-island{min-width:240px;height:44px;top:9px} #toasts{top:60px} }")
rep(T,
"#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;gap:10px;padding:0 12px 0 18px}",
"#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:48px;display:flex;align-items:center;gap:10px;padding:0 12px 0 18px}", 2)
rep(T,
"max-width:92vw;height:40px;background:rgba(35,38,51,.72)",
"max-width:92vw;height:48px;background:rgba(35,38,51,.72)")
rep(T,
"#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:10px 20px 22px;",
"#dyn-island .di-body{position:absolute;left:0;right:0;top:48px;padding:10px 20px 22px;", 2)
rep(T,
"    assert.ok(js.includes(\"box.style.top=(isl.offsetTop+islClosedH()+ISL_ACT[ISL_CUR].h+12)+'px'\"), 'when open, the toast top is the island bottom + 12px (offsetTop handles the breakpoint top)');\n    assert.ok(js.includes(\"box.style.top=''\"), 'when closed, the inline top is cleared so the CSS default applies');",
"    assert.ok(js.includes(\"const h=ISL_OPEN && ISL_ACT[ISL_CUR] ? islClosedH()+ISL_ACT[ISL_CUR].h : islClosedH();\"), 'the target bottom is open ? pill+pane : pill (Part E)');\n    assert.ok(js.includes(\"box.style.top=(isl.offsetTop+h+12)+'px'\"), 'the toast top is the island bottom + 12px in BOTH states (Part E)');\n    assert.ok(!js.includes(\"box.style.top=''\"), 'the inline top is never cleared — it is always set from the island bottom (Part E)');")

print('Repair 37 Part E patch applied.')
