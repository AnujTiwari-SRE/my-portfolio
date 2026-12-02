#!/usr/bin/env python3
"""Fix the three issues the user reported on 2026-12-02 19:07 IST:
1. Preview pane never appeared after selecting a project .md (or the resume):
   single click returned early to openProject/openResume without rendering
   the pane. Now single click ALWAYS previews; opening moves to double-click,
   and the first Quick Action opens the project / PDF for those files.
2. A maximised window was not truly full screen: .window.max set
   height:100% but the .window max-height (100vh-96px) and max-width
   (100vw-16px) caps still applied, leaving a gap above the taskbar.
3. The sidebar Anuj_Resume.pdf label wrapped onto two lines.
Run from ~/workspace/ciago-os-portfolio."""
import sys

def patch(path, pairs):
    s = open(path).read()
    for old, new, *rest in pairs:
        first_only = bool(rest and rest[0])
        n = s.count(old)
        if first_only:
            if n < 1:
                print(f'FAIL {path}: found {n}x: {old[:80]!r}')
                sys.exit(1)
            s = s.replace(old, new, 1)
            print(f'ok (first of {n}):', old[:60].replace('\n', '\\n'))
            continue
        if n != 1:
            print(f'FAIL {path}: found {n}x: {old[:80]!r}')
            sys.exit(1)
        s = s.replace(old, new)
        print('ok:', old[:60].replace('\n', '\\n'))
    open(path, 'w').write(s)

# --- Fix 1a: single click ALWAYS previews; opening moves to double-click.
patch('js/app.js', [
    ("""  body.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{
    const f=b.dataset.f;
    body.querySelectorAll('.file-item').forEach(x=>x.classList.toggle('selected', x===b));
    if(f==='projects'){ renderFiles(win,'/home/anuj/projects'); return; }
    if(f==='Anuj_Resume.pdf'){ openResume(); return; }
    if(f==='guestbook.log'){ openGuestbook(); return; }
    if(f.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===f); if(pr){ openProject(pr.slug); return; } }
    renderPreview(win, f, path);
  });""",
     """  body.querySelectorAll('[data-f]').forEach(b=>{
    const f=b.dataset.f;
    b.onclick=()=>{
      body.querySelectorAll('.file-item').forEach(x=>x.classList.toggle('selected', x===b));
      if(f==='projects'){ renderFiles(win,'/home/anuj/projects'); return; }
      renderPreview(win, f, path);
    };
    b.ondblclick=()=>{
      if(f==='Anuj_Resume.pdf'){ openResume(); return; }
      if(f==='guestbook.log'){ openGuestbook(); return; }
      if(f.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===f); if(pr){ openProject(pr.slug); return; } }
    };
  });"""),
    # --- Fix 1b: the first Quick Action opens the project / PDF for those
    # files, so single-click preview still offers a one-click way to open.
    # (Anchor on the line start only — the full line has fiddly quoting.)
    ("""  const rows=[['Type',meta.type],""",
     """  const isProjMd=name.endsWith('.md') && D.projects.some(x=>x.slug+'.md'===name);
  const isResume=name==='Anuj_Resume.pdf';
  const openLabel=isProjMd?'Open Project':isResume?'View PDF':'Open in VS Code';
  const rows=[['Type',meta.type],"""),
    # (Anchors avoid the file's backslash-escaped double quotes. The '>'
    # stays INSIDE the JS string — it closes the button tag — and only then
    # does the string close and openLabel concatenate.)
    (""">Open in VS Code</button>""",
     """>'+openLabel+'</button>"""),
    ("""').onclick=()=>{ const blob=new Blob([content],{type:'text/plain'});""",
     """').onclick=()=>{ if(isProjMd){ const pr=D.projects.find(x=>x.slug+'.md'===name); if(pr){ openProject(pr.slug); return; } } if(isResume){ openResume(); return; } const blob=new Blob([content],{type:'text/plain'});""",
     True),  # first_only: the 'more' action reuses the same blob pattern
])

# --- Fix 2: a maximised window must truly fill the screen above the taskbar.
patch('css/styles.css', [
    ('.window.max{left:0!important;top:0!important;width:100%!important;height:100%!important;border-radius:0}',
     '.window.max{left:0!important;top:0!important;width:100%!important;height:calc(100vh - 60px)!important;max-width:100%!important;max-height:calc(100vh - 60px)!important;border-radius:0}'),
    # --- Fix 3: the sidebar Anuj_Resume.pdf label wrapped onto two lines.
    ('.sidebar button{display:block;width:100%;text-align:left;background:none;border:0;color:var(--text);padding:7px}',
     '.sidebar button{display:block;width:100%;text-align:left;background:none;border:0;color:var(--text);padding:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'),
])
print('PATCH OK')
