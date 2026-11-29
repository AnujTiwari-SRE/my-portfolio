import pathlib

P = pathlib.Path('/home/hatch/workspace/ciago-os-portfolio')
CSS = P / 'css/styles.css'
JS = P / 'js/app.js'

def rep(path, old, new, n=1):
    s = path.read_text()
    c = s.count(old)
    assert c == n, f'{path.name}: expected {n} of {old[:60]!r}, found {c}'
    path.write_text(s.replace(old, new, 1))
    print('ok:', old[:60].replace('\n', ' '))

# ---------- CSS ----------
# 1. Top-bar pill labels: visible >=1200px (laptops), hidden below 1200px.
#    The selector itself was already the correct descendant form
#    (.tb-left .tb-label); only the breakpoint was wrong (1250 -> 1199).
rep(CSS, "@media (max-width:1250px){ .tb-left .tb-label{display:none} }",
         "@media (max-width:1199px){ .tb-left .tb-label{display:none} }")

# 2. Step 2 animation + macOS theme block (appended).
css = CSS.read_text()
block = '''
/* ---- Step 2: macOS spring animations (permanent) + optional macOS theme ---- */
/* web-perf: every Step 2 animation moves transform/opacity only — no layout
   properties, so CLS stays 0 and the compositor runs the motion. */
.window{animation:winIn .38s cubic-bezier(0.22,1,0.36,1)}
@keyframes winIn{from{opacity:0;transform:scale(.96) translateY(10px)}to{opacity:1;transform:scale(1) translateY(0)}}
.window.closing{animation:winOut .18s cubic-bezier(0.22,1,0.36,1) forwards}
@keyframes winOut{to{opacity:0;transform:scale(.96) translateY(8px)}}
.window.genie{transition:transform .45s cubic-bezier(0.22,1,0.36,1),opacity .45s;transform:translateY(38vh) scale(.06);opacity:0;transform-origin:50% 100%}
.window.dragging{box-shadow:0 28px 60px rgba(0,0,0,0.65);transition:box-shadow .18s ease;cursor:grabbing}
.dock-item .ico{display:inline-block;will-change:transform}
.dock-item.launch .ico{animation:dockBounce .5s cubic-bezier(0.22,1,0.36,1)}
@keyframes dockBounce{0%{transform:scale(1)}30%{transform:scale(1.28) translateY(-10px)}60%{transform:scale(.94)}100%{transform:scale(1)}}
/* macOS theme preset (optional, alongside Adwaita Dark/Light) */
body[data-theme="macos"]{--bg:#1c1c1e;--panel:#2c2c2e;--panel2:#3a3a3c;--green:#0a84ff;--green2:#64d2ff;--dim:#c7c7cc;--text:#f5f5f7;--muted:#aeaeb2;--red:#ff5f57;--amber:#febc2e;--border:#48484a;--accent:#0a84ff;--btn-text:#fff;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display",system-ui,sans-serif}
body[data-theme="macos"] .win-title{background:rgba(255,255,255,.06);backdrop-filter:blur(20px) saturate(1.4);-webkit-backdrop-filter:blur(20px) saturate(1.4)}
body[data-theme="macos"] .window{border-radius:14px;box-shadow:0 24px 60px rgba(0,0,0,.55)}
body[data-theme="macos"] #dock{background:color-mix(in srgb,#ffffff 16%,transparent);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4)}
body[data-theme="macos"] .win-btns{position:absolute;left:12px;top:0;bottom:0;margin-left:0;padding-right:0;gap:8px}
body[data-theme="macos"] .win-btns .close{order:1}
body[data-theme="macos"] .win-btns .min{order:2}
body[data-theme="macos"] .win-btns .max{order:3}
body[data-theme="macos"] .win-title-text{left:76px;right:16px}
body[data-theme="macos"] .win-btns button{width:12px;height:12px;border-radius:50%;padding:0}
body[data-theme="macos"] .win-btns button svg{display:none}
body[data-theme="macos"] .win-btns button.close{background:#ff5f57}
body[data-theme="macos"] .win-btns button.min{background:#febc2e}
body[data-theme="macos"] .win-btns button.max{background:#28c840}
body[data-theme="macos"] .win-btns button::after{content:'';font-size:10px;line-height:1;color:rgba(0,0,0,.55);opacity:0;font-weight:700}
body[data-theme="macos"] .win-title:hover .win-btns button::after{opacity:1}
body[data-theme="macos"] .win-btns button.close::after{content:'×'}
body[data-theme="macos"] .win-btns button.min::after{content:'−'}
body[data-theme="macos"] .win-btns button.max::after{content:'+'}
'''
assert 'Step 2: macOS spring animations' not in css
CSS.write_text(css + block)
print('ok: Step 2 CSS block appended')

# ---------- JS ----------
# 3. Reopen an existing window: restore from genie + replay the spring-in.
rep(JS, r"""if(windows[id]){ const el=windows[id]; el.style.display='flex'; focusWin(id); return el; }""",
        r"""if(windows[id]){ const el=windows[id]; if(el.classList.contains('closing')){ el.remove(); delete windows[id]; } else { el.classList.remove('genie'); el.style.display='flex'; el.style.animation='none'; void el.offsetWidth; el.style.animation=''; focusWin(id); return el; } }""")

# 4. Minimize: genie shrink toward the dock, then hide.
rep(JS, r"""el.querySelector('[data-a="min"]').onclick=()=>{ el.style.display='none'; updateTaskbar(); };""",
        r"""el.querySelector('[data-a="min"]').onclick=()=>{ if(el.classList.contains('genie')) return; el.classList.add('genie'); setTimeout(()=>{ el.style.display='none'; el.classList.remove('genie'); updateTaskbar(); },450); };""")

# 5. Close: spring fade-out, then remove (guarded against double-close).
rep(JS, r"""function closeWin(id){ const el=windows[id]; if(el) el.remove(); delete windows[id]; if(focusedWin===id) focusedWin=null; updateTaskbar(); }""",
        r"""function closeWin(id){ const el=windows[id]; if(!el) return; if(el.classList.contains('closing')) return; el.classList.add('closing'); setTimeout(()=>{ el.remove(); delete windows[id]; if(focusedWin===id) focusedWin=null; updateTaskbar(); },180); }""")

# 6. Drag float: scale 1.012 + velocity tilt while dragging.
rep(JS, r"""const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false,snapSide=null;""",
        r"""const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false,snapSide=null,lastX=0;""")
rep(JS, r"""bar.addEventListener('mousedown',e=>{ if(e.target.tagName==='BUTTON')return; drag=true; sx=e.clientX; sy=e.clientY; ox=el.offsetLeft; oy=el.offsetTop; });""",
        r"""bar.addEventListener('mousedown',e=>{ if(e.target.tagName==='BUTTON')return; drag=true; sx=e.clientX; sy=e.clientY; ox=el.offsetLeft; oy=el.offsetTop; lastX=e.clientX; el.classList.add('dragging'); el.style.transform='scale(1.012)'; });""")
rep(JS, r"""el.style.top=Math.max(0,oy+e.clientY-sy)+'px'; if(e.clientX<=4)""",
        r"""el.style.top=Math.max(0,oy+e.clientY-sy)+'px'; const vx=e.clientX-lastX; lastX=e.clientX; const tilt=Math.max(-2,Math.min(2,vx*0.12)); el.style.transform='scale(1.012) rotate('+tilt.toFixed(2)+'deg)'; if(e.clientX<=4)""")
rep(JS, r"""document.addEventListener('mouseup',()=>{ if(!drag) return; drag=false; if(snapSide){""",
        r"""document.addEventListener('mouseup',()=>{ if(!drag) return; drag=false; el.classList.remove('dragging'); el.style.transform=''; if(snapSide){""")

# 7. Taskbar restore replays the spring-in too.
rep(JS, r"""b.onclick=()=>{ const el=windows[id]; el.style.display = el.style.display==='none' ? 'flex':'none'; if(el.style.display!=='none') focusWin(id); updateTaskbar(); };""",
        r"""b.onclick=()=>{ const el=windows[id]; const show=el.style.display==='none'; el.style.display = show ? 'flex':'none'; if(show){ el.classList.remove('genie'); el.style.animation='none'; void el.offsetWidth; el.style.animation=''; focusWin(id); } updateTaskbar(); };""")

# 8. Dock magnification (pointer:fine only, rAF-throttled) + launch bounce.
rep(JS, r"""document.querySelectorAll('#dock [data-open]').forEach(b=>b.onclick=()=>route(b.dataset.open));""",
        r"""document.querySelectorAll('#dock [data-open]').forEach(b=>b.onclick=()=>{ b.classList.remove('launch'); void b.offsetWidth; b.classList.add('launch'); route(b.dataset.open); });
  if(dock && matchMedia('(pointer:fine)').matches){ let magRaf=0;
    dock.addEventListener('mousemove',e=>{ if(magRaf) return; magRaf=requestAnimationFrame(()=>{ magRaf=0; dock.querySelectorAll('.dock-item').forEach(b=>{ const r=b.getBoundingClientRect(); const d=Math.abs(e.clientX-(r.left+r.width/2)); const f=Math.max(0,1-d/90); const s=1+0.32*f; b.querySelector('.ico').style.transform='translateY(-'+((s-1)*22).toFixed(1)+'px) scale('+s.toFixed(3)+')'; }); }); });
    dock.addEventListener('mouseleave',()=>{ dock.querySelectorAll('.dock-item .ico').forEach(i=>{ i.style.transform=''; }); });
  }""")

# 9. Settings: offer the macOS theme preset.
rep(JS, r"""<option value="amber">Amber Terminal</option></select>""",
        r"""<option value="amber">Amber Terminal</option><option value="macos">macOS (optional)</option></select>""")

print('ALL JS PATCHES OK')
