#!/usr/bin/env python3
"""Fix batch 2 for the muse.ai replication (user-approved 2026-12-07):
 1. Settings popup wider (680 -> 760px), still one fixed size; chat window untouched.
 2. Side dock never opens while any window is maximised/full screen.
 3. No scheduled tasks in the chat UI (right panel or anywhere); the underlying
    tasks are untouched — only their display here is removed.
 4. Centred avatar pill gets a solid background/border/shadow so it stands out.
 5. Approvals tab kept, but its history entries are removed (honest empty state).
 6. AI reply text crisp: .mu-bot switches from serif to the system sans stack.
 7. Chat context gains data/ciago-os.json (CHAT_FILES + system prompt).
Line-splice / exact-replace patch. Run once from the repo root; aborts if any
anchor is missing (count != 1). Backslash escapes: JS \\uXXXX is written as
\\\\uXXXX in the Python source so the output keeps the literal escape.
"""
import pathlib
import sys

ROOT = pathlib.Path('/home/hatch/workspace/ciago-os-portfolio')

def patch(path, pairs):
    p = ROOT / path
    src = p.read_text()
    for old, new in pairs:
        n = src.count(old)
        if n != 1:
            print(f'ABORT {path}: anchor found {n}x (want 1): {old[:90]!r}')
            sys.exit(1)
        src = src.replace(old, new, 1)
    p.write_text(src)
    print(f'patched {path} ({len(pairs)} replacements)')

def splice(path, start_marker, end_marker, new_text):
    p = ROOT / path
    src = p.read_text()
    a = src.index(start_marker)
    b = src.index(end_marker, a)
    src = src[:a] + new_text + src[b:]
    p.write_text(src)
    print(f'spliced {path}: {start_marker[:50]!r} .. {end_marker[:50]!r}')

# ---------------------------------------------------------------- js/app.js
# ---- 2. Dock: never open while a window is maximised. ----
patch('js/app.js', [
    # anyWinMax helper, right after the dock state declarations.
    ("""    let edgeDockOpen=false, edgeOverlap=false;
""",
     """    let edgeDockOpen=false, edgeOverlap=false;
    /* Fix batch 2: a maximised / full-screen window must never let the side
       dock open — the dock's hover strip (::after) sits on the left edge even
       when the bump is hidden, so hiding the bump is not enough. */
    function anyWinMax(){ for(const id in windows){ const w=windows[id]; if(w && w.style.display!=='none' && !w.classList.contains('closing') && w.classList.contains('max')) return true; } return false; }
"""),
    # Auto-close the dock when a window going full screen overlaps the strip.
    ("""    if(hit!==edgeOverlap){ edgeOverlap=hit; edgeSync(); }
""",
     """    if(hit!==edgeOverlap){ edgeOverlap=hit; edgeSync(); }
    /* Fix batch 2: a window going full screen closes the dock. The typeof guard
       is for the R47/R48 harnesses, which eval this function standalone. */
    if(hit && typeof anyWinMax==='function' && anyWinMax() && sd.classList.contains('open')) dockSetOpen(false);
"""),
    # Gate every dock open on "no window is maximised".
    ("""    const dockSetOpen=open=>{
      const was=sd.classList.contains('open');
""",
     """    const dockSetOpen=open=>{
      if(open && anyWinMax()) return; /* Fix batch 2: the dock never opens while a window is full screen */
      const was=sd.classList.contains('open');
"""),
    # 5. Stop seeding approvals (history is removed, not the tab).
    ("""  MU.approvals=muLoadApprovals()||CHAT_APPROVALS_SEED.slice(); muSaveApprovals();
""",
     """  MU.approvals=[]; muSaveApprovals(); /* Fix batch 2: no approval history is kept or shown */
"""),
    ("""MU.approvals=CHAT_APPROVALS_SEED.slice();""",
     """MU.approvals=[];"""),
])

# ---- 3 + 5. Remove the CHAT_SCHED and CHAT_APPROVALS_SEED consts entirely
# (nothing renders them any more; the underlying scheduled tasks / cron jobs
# are untouched — only the chat UI display is removed). ----
splice('js/app.js',
      "/* The user's real scheduled tasks, as shown in their Muse right panel",
      "const CHAT_CHIPS=",
      """/* Fix batch 2: scheduled tasks and approval history are NOT shown in the
   chat UI (the user asked for neither, in the right panel or anywhere).
   The scheduled tasks themselves are untouched — only their display here
   was removed. */
""")

# ---- 5. muLoadApprovals is unused once the seed is gone. ----
patch('js/app.js', [
    ("""function muLoadApprovals(){ try{ const a=JSON.parse(localStorage.getItem('ciago_chat_approvals')||'null'); return Array.isArray(a)?a:null; }catch(e){ return null; } }
""",
     """"""),
])

# ---- 3. Activity tab: no scheduled-tasks section at all. ----
splice('js/app.js',
      "  if(MU.rightTab==='activity'){",
      "  if(MU.rightTab==='approvals'){",
      """  if(MU.rightTab==='activity'){
    const items=(MU.activity||[]);
    let html='';
    html+='<div class="mu-today-h">Today</div>';
    const shown=items.filter(a=>a&&a.title);
    html+=shown.length?shown.map(a=>{
      const ico=a.status==='working'?'<span class="mu-act-working">'+muRailIcon('working')+'</span>':'<span class="mu-act-check">'+muRailIcon('check')+'</span>';
      return '<button class="mu-act" data-mu-act="'+esc(a.id)+'">'+ico+'<span class="mu-act-txt"><b>'+esc(a.title)+'</b><small>'+esc(a.desc||'')+(a.desc?' \\u00b7 ':'')+esc(muRelTime(a.t))+'</small></span></button>';
    }).join(''):'<p class="mu-empty">No activity yet \\u2014 send a message and it will show up here.</p>';
    pane.innerHTML=html;
    pane.querySelectorAll('[data-mu-act]').forEach(b=>b.onclick=()=>muActivityDetail(b.dataset.muAct));
    return;
  }
""")

# ---- 5. Approvals tab: kept, but always the honest empty state. ----
splice('js/app.js',
      "  if(MU.rightTab==='approvals'){",
      "  /* Identity */",
      """  if(MU.rightTab==='approvals'){
    pane.innerHTML='<div class="mu-today-h">Approvals</div><p class="mu-empty">No approval history.</p>';
    return;
  }
""")

# ---------------------------------------------------------------- css/styles.css
patch('css/styles.css', [
    # 1. Settings popup wider: 680 -> 760px, same height, still one fixed size.
    (""".mu-modal-card.mu-settings-card{width:min(680px,94%);height:min(560px,86%);max-height:86%;overflow:hidden;display:flex;flex-direction:column}""",
     """.mu-modal-card.mu-settings-card{width:min(760px,94%);height:min(560px,86%);max-height:86%;overflow:hidden;display:flex;flex-direction:column}"""),
    # 4. Centred avatar pill: solid lighter background, stronger border, shadow —
    # the thread behind it is pure black, so the old translucent dark pill
    # blended in. Position and two-line content are unchanged.
    (""".mu-pill{position:absolute;top:64px;left:50%;transform:translateX(-50%);z-index:8;display:flex;align-items:center;gap:8px;background:rgba(20,20,20,.92);border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:5px 14px 5px 5px;font-size:13px;color:#ececea;cursor:pointer}""",
     """.mu-pill{position:absolute;top:64px;left:50%;transform:translateX(-50%);z-index:8;display:flex;align-items:center;gap:8px;background:#2b2b2e;border:1px solid rgba(255,255,255,.38);border-radius:999px;padding:5px 14px 5px 5px;font-size:13px;color:#ececea;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.65),0 0 0 1px rgba(0,0,0,.35)}"""),
    # 6. AI replies were serif (Georgia) on dark — the only serif in the UI,
    # which is why the reply text looked softer than everything else.
    # Same size / line-height, system sans stack like the rest of the UI.
    (""".mu-bot{display:flex;gap:12px;font-family:Georgia,'Iowan Old Style','Palatino Linotype',serif;font-size:16px;line-height:1.65;max-width:100%}""",
     """.mu-bot{display:flex;gap:12px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;font-size:16px;line-height:1.65;max-width:100%}"""),
])

# ---------------------------------------------------------------- scripts/kv-worker.js
patch('scripts/kv-worker.js', [
    # 7. The Ciago OS guide joins the chat context (10 files now).
    ("""const CHAT_FILES = ["profile", "company", "projects", "experience", "education", "skills", "opensource", "socials", "system"];""",
     """const CHAT_FILES = ["profile", "company", "projects", "experience", "education", "skills", "opensource", "socials", "system", "ciago-os"];"""),
    ("""  CHAT_CTX = "You are ChatGPT inside Ciago OS, the portfolio desktop of Anuj Kumar Tiwari, Software Engineer in Bangalore, India, and Founder of Ciago Technologies (2026\\u2013). " +
    "Answer naturally, in plain text, from ONLY the portfolio data below. If the data does not cover something, say so plainly \\u2014 never invent facts, links, numbers or dates. " +""",
     """  CHAT_CTX = "You are ChatGPT inside Ciago OS, the portfolio desktop of Anuj Kumar Tiwari, Software Engineer in Bangalore, India, and Founder of Ciago Technologies (2026\\u2013). " +
    "Answer naturally, in plain text, from ONLY the portfolio data and the Ciago OS guide below. The CIAGO-OS section describes Ciago OS itself \\u2014 its apps and how to use them \\u2014 so use it to answer questions about the OS (for example how to use Project Hub, DB Studio, the Code editor, the Ciago Browser, the Terminal, Files, or Music). If the data does not cover something, say so plainly \\u2014 never invent facts, links, numbers or dates. " +"""),
    ("""   with ALL portfolio data (data/*.json from KV) as system context.""",
     """   with ALL portfolio data (data/*.json from KV) plus the Ciago OS guide
   (data/ciago-os.json) as system context."""),
])

print('fix batch 2 patch applied')
