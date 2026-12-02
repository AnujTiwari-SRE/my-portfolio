#!/usr/bin/env python3
"""Aero Phase 2 repair (browser verification 2026-12-02 ~17:04 IST):
1. Files window lost its traffic lights + showed the title twice: renderFiles
   used `.win-title span` (now the .win-btns span) to set the title. Use
   .win-title-text. Same for the System Monitor's window-title read.
2. Windows looked opaque, not glass: the window background was 88% opaque.
   Lower to 78% so the wallpaper shows through faintly.
3. Terminal "Kali Dark" pill overlapped the green traffic light: .term-hdr-left
   was an in-flow flex item starting at x=0, under the absolute traffic lights.
   Position it absolutely after the lights and push the terminal title right.
4. The 'file' icon SVG was a folder shape: replace it with the document shape.
5. Notifications still showed repeats from before the fix: dedupe 'edge'
   events by title (the colo varies but it is the same event) and add a one-time
   cleanup that dedupes the stored list the same way.
6. Long file names (Anuj_Resume.pdf) wrap awkwardly in the Files grid.
Run from ~/workspace/ciago-os-portfolio."""
import sys

def patch(path, pairs):
    s = open(path).read()
    for old, new in pairs:
        n = s.count(old)
        if n == 0:
            print('FAIL: not found in', path, ':', old[:80].replace('\n','\\n')); sys.exit(1)
        if n != 1:
            print(f'FAIL: found {n}x in {path}:', old[:80].replace('\n','\\n')); sys.exit(1)
        s = s.replace(old, new)
        print('ok:', old[:60].replace('\n','\\n'))
    open(path, 'w').write(s)

# --- app.js ---
patch('js/app.js', [
    # 1. Files title: target .win-title-text, not the first span (which is .win-btns now).
    ("  win.querySelector('.win-title span').textContent = 'File Manager — '+path;",
     "  win.querySelector('.win-title-text').textContent = 'File Manager — '+path;"),
    # 1b. System Monitor reads the window title the same way.
    ("    b.querySelector('#mon-procs').innerHTML=Object.keys(windows).map(id=>'<p>▸ '+esc(windows[id].querySelector('.win-title span').textContent)+' <span class=\"muted\">['+esc(id)+']</span></p>').join('')||'<p class=\"muted\">No windows open.</p>';",
     "    b.querySelector('#mon-procs').innerHTML=Object.keys(windows).map(id=>'<p>▸ '+esc(windows[id].querySelector('.win-title-text').textContent)+' <span class=\"muted\">['+esc(id)+']</span></p>').join('')||'<p class=\"muted\">No windows open.</p>';"),
    # 5. notify(): dedupe 'edge' by title only (the colo varies, same event);
    #    everything else by title+body. Plus a one-time cleanup of the stored list.
    ("""  const n={t:Date.now(), title:o.title||'', body:o.body||'', icon:o.icon||'bell', category:o.category||'system'};
  if(NOTIFS.some(x=>x.title===n.title && x.body===n.body)) return showToastEl(n);""",
     """  const n={t:Date.now(), title:o.title||'', body:o.body||'', icon:o.icon||'bell', category:o.category||'system'};
  const nkey=n.category==='edge'?n.title:n.title+'|'+n.body;
  if(NOTIFS.some(x=>(x.category==='edge'?x.title:x.title+'|'+x.body)===nkey)) return showToastEl(n);"""),
    # 4. 'file' icon: replace the folder-shaped path with the document shape.
    (""" 'file':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 1C1.355469 1 0 2.355469 0 4v8c0 1.644531 1.355469 3 3 3h8.882812c.832032 0 1.578126-.402344 2.054688-.9375.472656-.53125.738281-1.167969.910156-1.800781l.972656-2.609375C16.210938 8.203125 15.726562 7 15 6.484375c-.484375-.34375-.714844-.292969-1-.324219V5c0-.855469-.558594-1.589844-1.09375-1.828125-.417969-.1875-.808594-.183594-.953125-.171875H8.414062L6.707031 1.292969C6.519531 1.105469 6.265625 1 6 1zm0 2h2.585938l1.707031 1.707031C7.480469 4.894531 7.734375 5 8 5h4v1H7h.039062c-.914062-.039062-1.746093.394531-2.1875.96875C4.136719 8.195312 3.691406 9.25 3.050781 10.6875c-.171875.527344.113281 1.09375.636719 1.265625.527344.167969 1.09375-.117187 1.261719-.640625.488281-1.011719.921875-1.816406 1.339843-2.808594C6.5 8 6.992188 8.011719 7.1875 8H13c1 0 1.046875.703125.886719 1.128906l-.96875 2.609375c-.121094.4375-.300781.800781-.476563.996094-.175781.199219-.285156.265625-.558594.265625H3c-.570312 0-1-.429688-1-1V4c0-.570312.46875-.792969 1-1m9.105469 1.996094h.003906V5h.003906l-.003906.003906h-.003906V5h-.015625l-.003906-.003906zm0 0"/></svg>',""",
     """ 'file':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4.96875 1.003906c-1.644531 0-3 1.355469-3 3v9c0 1.644532 1.355469 3 3 3h6c1.644531 0 3-1.355468 3-3v-7.5c0-.265625-.105469-.519531-.292969-.707031l-3.5-3.5c-.1875-.1875-.441406-.292969-.707031-.292969zm0 2h4v1.5q0 1.5 1.5 1.5h1.5v7c0 .570313-.429688 1-1 1h-6c-.570312 0-1-.429687-1-1v-9c0-.570312.429688-1 1-1m0 0"/></svg>',"""),
])

# 5b. One-time dedupe cleanup of the stored notification list (runs at load,
# right after the seeded-demo cleanup IIFE).
s = open('js/app.js').read()
anchor = """(function(){ const DEMO=new Set(['File Operations|All file operations have been completed','Software Updates Downloaded|Software updates have been downloaded and are ready to install']); const before=NOTIFS.length; NOTIFS=NOTIFS.filter(n=>!DEMO.has(n.title+'|'+n.body)); if(NOTIFS.length!==before) saveNotifs(); try{ localStorage.removeItem('ciago_notifs_seeded'); }catch(e){} })();"""
assert s.count(anchor) == 1, 'cleanup anchor not found'
s = s.replace(anchor, anchor + """
// One-time dedupe of notifications stored before the fix (e.g. "Edge connected"
// once per visit, "Recruiter Mode" once per visit): keep only the newest of each key.
(function(){ const seen=new Set(), kept=[]; for(const n of NOTIFS){ const k=n.category==='edge'?n.title:n.title+'|'+n.body; if(seen.has(k)) continue; seen.add(k); kept.push(n); } if(kept.length!==NOTIFS.length){ NOTIFS=kept; saveNotifs(); } })();""")
open('js/app.js', 'w').write(s)
print('ok: one-time notification dedupe cleanup')

# --- css/styles.css ---
patch('css/styles.css', [
    # 2. Window glass: 88% -> 78% opaque so the wallpaper shows through faintly.
    (".window{position:absolute;background:rgba(35,38,51,.88);",
     ".window{position:absolute;background:rgba(35,38,51,.78);"),
    # 3. Terminal header left: absolute, after the traffic lights (12+14+8+14+8+14=70px).
    (".term-hdr-left #term-newtab{width:24px;height:24px;",
     ".term-hdr-left{position:absolute;left:76px;top:0;bottom:0;display:flex;align-items:center;gap:8px}\n.term-hdr-left #term-newtab{width:24px;height:24px;"),
    # 3b. Terminal title moves right of the header-left group (76 + 24 + 8 + ~70 pill + 8 margin).
    ("\n.term-window .win-title-text{left:150px}",
     "\n.term-window .win-title-text{left:186px}"),
    # 3c. Small profiles: 32px traffic lights end at 124px, so the header-left
    # group starts at 132px, the theme pill hides (theme still in Settings),
    # and the terminal title clears the new-tab button at 164px.
    ("body[data-vp=\"cover\"] .term-window .win-title-text,body[data-vp=\"phone\"] .term-window .win-title-text,body[data-vp=\"fold\"] .term-window .win-title-text,body[data-vp=\"tablet\"] .term-window .win-title-text{left:150px}",
     "body[data-vp=\"cover\"] .term-window .win-title-text,body[data-vp=\"phone\"] .term-window .win-title-text,body[data-vp=\"fold\"] .term-window .win-title-text,body[data-vp=\"tablet\"] .term-window .win-title-text{left:164px}\nbody[data-vp=\"cover\"] .term-hdr-left,body[data-vp=\"phone\"] .term-hdr-left,body[data-vp=\"fold\"] .term-hdr-left,body[data-vp=\"tablet\"] .term-hdr-left{left:132px}\nbody[data-vp=\"cover\"] #term-theme,body[data-vp=\"phone\"] #term-theme,body[data-vp=\"fold\"] #term-theme,body[data-vp=\"tablet\"] #term-theme{display:none}"),
    # 2b. The Terminal's inner #term layer was 92% opaque (and Adwaita fully
    # opaque), hiding the glass behind it. Make it translucent too.
    ("#term.term-kali{background:rgba(19,21,26,.92);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}",
     "#term.term-kali{background:rgba(19,21,26,.55);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}"),
    ("#term.term-adwaita{background:#18181b}",
     "#term.term-adwaita{background:rgba(24,24,27,.55)}"),
    # 6. Long file names wrap cleanly in the Files grid.
    (".file-item{background:transparent;border:0;color:var(--text);padding:10px;border-radius:6px;text-align:center;transition:background .15s ease,transform .15s ease}",
     ".file-item{background:transparent;border:0;color:var(--text);padding:10px;border-radius:6px;text-align:center;transition:background .15s ease,transform .15s ease;overflow-wrap:break-word}"),
])

print('PATCH OK — Phase 2 repair applied')
