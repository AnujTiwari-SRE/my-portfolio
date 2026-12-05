#!/usr/bin/env python3
"""Repair 47, part 2: Project Hub live terminal (Item 1) + live-only links
(Items 5/6).
- Item 1: the Integrated Build Terminal is LIVE - an input line wired to the
  existing runCmd (the Terminal app's runner). Run opens the live URL in the
  Ciago Browser (when one exists) and shows the real project state (real ls
  of the project's VFS folder, git status when it is a git clone). Build runs
  the real steps the terminal CAN do (cd, git status, ls) and prints an
  honest line naming the real build tool for the stack instead of faking
  build output. Debug opens the real Terminal at the project folder. The
  "Local demo - builds run in your Terminal, not here." note and the dead
  prompt are gone.
- Items 5/6: projects with no repo (campus-meet, shopping-app) show ONLY
  the Live link - no Repo button and no "no public repo link" note (a plain
  "-" is used where a value is absent, as elsewhere in the hub).
NOTE: js/app.js uses literal em-dash / middot characters in these spots,
so the anchors below use the literal characters too.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js

def rep(old, new, msg):
    global js
    assert js.count(old) == 1, 'anchor not unique/found: ' + msg + ' (count=' + str(js.count(old)) + ')'
    js = js.replace(old, new, 1)

# --- live-terminal helpers, inserted after phLogPush ---
rep(
    """function phLogPush(line){ phLog.push(line); if(phLog.length>40) phLog=phLog.slice(-40); }""",
    """function phLogPush(line){ phLog.push(line); if(phLog.length>40) phLog=phLog.slice(-40); }
/* Repair 47: the Integrated Build Terminal is LIVE. It runs commands through
   the same runCmd the Terminal app uses, in the selected project's folder.
   The log is kept as plain-text lines in phLog (so it survives a re-render);
   runCmd prints into a persistent detached element (phTermOut) and the live
   <pre> shows its HTML. The hub terminal keeps its own cwd (phCwd); the
   main Terminal's cwd is saved and restored around each command, and its
   title is re-synced afterwards. */
let phTermOut=null, phCwd='/home/anuj/projects', phCwdSlug=null;
function phProjectDir(p){ return gitClones.includes(p.slug)? '/home/anuj/projects/'+p.slug : '/home/anuj/projects'; }
function phEnsureCwd(p){ if(!p) return; if(phCwdSlug!==p.slug){ phCwd=phProjectDir(p); phCwdSlug=p.slug; } }
function phTermPrompt(){ return 'anuj@ciago-os '+termPath(phCwd)+' $ '; }
function phSyncTermLog(){
  if(!phTermOut) return;
  const lines=(phTermOut.textContent||'').split('\\n');
  if(lines.length&&lines[lines.length-1]==='') lines.pop();
  phLog=lines.slice(-40);
}
function phExec(cmd){
  const raw=(cmd||'').trim(); if(!raw) return;
  if(typeof document==='undefined') return; /* node harness: no DOM */
  if(!phTermOut) phTermOut=document.createElement('pre');
  const first=raw.split(/\\s+/)[0];
  print(phTermOut, phTermPrompt()+esc(raw)+'\\n');
  if(first==='exit'){ print(phTermOut, 'exit — the Integrated Build Terminal stays open; close the Project Hub window to leave.\\n'); }
  else if(first==='btop'){ print(phTermOut, 'btop opens in the Terminal app — use Debug, or type btop in the Terminal.\\n'); }
  else {
    const oldCwd=cwd; cwd=phCwd;
    runCmd(phTermOut, raw);
    phCwd=cwd; cwd=oldCwd;
    if(typeof setTermTitle==='function') setTermTitle();
  }
  phSyncTermLog();
  /* Async commands (curl, systemctl status, neofetch) print later into the
     same detached element - pick up their output once, in place, without
     rebuilding the input the user may be typing in. */
  setTimeout(()=>{ phSyncTermLog(); const live=document.querySelector('.ph-term'); if(live) live.innerHTML=phTermOut.innerHTML; }, 900);
}
function phRefreshTermLive(){
  if(typeof document==='undefined') return;
  const live=document.querySelector('.ph-term');
  if(live&&phTermOut) live.innerHTML=phTermOut.innerHTML;
  else if(live) live.textContent=phLog.join('\\n');
  const pr=document.querySelector('.ph-term-prompt');
  if(pr) pr.textContent=phTermPrompt();
  const inp=document.querySelector('.ph-term-in');
  if(inp) inp.focus();
}
function phBuildTool(p){
  const s=(p.stack||[]).join(' ').toLowerCase();
  if(/\\bgo\\b/.test(s)) return 'go build ./...';
  if(/rust/.test(s)) return 'cargo build';
  if(/python/.test(s)) return 'python -m build';
  if(/react|next\\.js|typescript|javascript|styled components|framer/.test(s)) return 'npm run build';
  if(/java/.test(s)) return './gradlew build';
  return '';
}
function phRunAction(p, action){
  phEnsureCwd(p);
  const dir=phProjectDir(p), cloned=gitClones.includes(p.slug);
  if(action==='run'){
    if(p.liveUrl) dbOpenUrlInBrowser(p.liveUrl);
    phExec('cd '+dir+(cloned?' && git status && ls':' && ls'));
    if(!p.liveUrl) phExec('echo '+p.slug+' has no live URL — the listing above is the real project state.');
  } else if(action==='build'){
    phExec('cd '+dir+' && git status && ls');
    const tool=phBuildTool(p);
    if(tool) phExec('echo build tool: '+tool+' — run it in your local terminal (this demo terminal has no npm/cargo/make)');
    else phExec('echo no standard build tool detected for this stack — check the repo README for the build command');
  } else if(action==='debug'){
    openTerminal();
    const out=document.querySelector('#term-out');
    if(out){ print(out, kaliPromptHTML(cwd,termRoot)+'cd '+dir+'\\n'); runCmd(out,'cd '+dir); out.scrollTop=out.scrollHeight; }
    phExec('echo debug: opened the Terminal at '+dir+' — set breakpoints there');
  }
  phRefreshTermLive();
}""",
    'live terminal helpers')

# --- phProjectHTML: live terminal card, live-only links, no "no repo" note ---
rep(
    """function phProjectHTML(p){
  const repo=p.githubUrl||null;
  const stack=(p.stack||[]).map(x=>'<span class="ph-chip">'+esc(x)+'</span>').join('');
  const log=phLog.length? phLog.map(l=>esc(l)).join('\\n') : 'No commands yet — Run, Build or Debug appends here.\\nLocal demo — builds run in your Terminal, not here.';""",
    """function phProjectHTML(p){
  phEnsureCwd(p);
  const repo=p.githubUrl||null;
  const stack=(p.stack||[]).map(x=>'<span class="ph-chip">'+esc(x)+'</span>').join('');
  const log=phLog.length? phLog.map(l=>esc(l)).join('\\n') : 'Type a command below, or click Run, Build or Debug.';""",
    'phProjectHTML head')
rep(
    """    +'<p class="ph-links">Live: '+(p.liveUrl?'<a href="#" data-ph-open="'+esc(p.liveUrl)+'">'+esc(p.liveUrl)+'</a>':'—')+' · Repo: '+(repo?'<a href="#" data-ph-open="'+esc(repo)+'">'+esc(repo)+'</a>':'—')+'</p>'""",
    """    +'<p class="ph-links">Live: '+(p.liveUrl?'<a href="#" data-ph-open="'+esc(p.liveUrl)+'">'+esc(p.liveUrl)+'</a>':'—')+(repo?' · Repo: <a href="#" data-ph-open="'+esc(repo)+'">'+esc(repo)+'</a>':'')+'</p>'""",
    'phProjectHTML links line')
# The "no public repo link" note appears 3x (Git row, Git card, Git table) -> plain "-".
assert js.count('— no public repo link') == 3, 'expected 3 no-repo notes, found ' + str(js.count('— no public repo link'))
js = js.replace('— no public repo link', '—')
rep(
    """+'</div><div class="ph-card"><h3>Integrated Build Terminal</h3><pre class="ph-term">'+log+'\\nanuj@ciago-os ~/projects/'+esc(p.slug)+' $ _</pre></div></div>'""",
    """+'</div><div class="ph-card"><h3>Integrated Build Terminal</h3><pre class="ph-term">'+log+'</pre><div class="ph-term-line"><span class="ph-term-prompt">'+esc(phTermPrompt())+'</span><input class="ph-term-in" placeholder="Type a command — try: ls" aria-label="Integrated Build Terminal input" autocomplete="off" spellcheck="false"></div><p class="muted">Live terminal — commands run through the same runner as the Terminal app (ls, cd, git status, pwd, cat).</p></div></div>'""",
    'live terminal card')

# --- openProjectHub: Run/Build/Debug do real things; the input runs commands ---
rep(
    """      const rn=e.target.closest('[data-ph-run]'); if(rn){ const p=phSelected(); if(p){ phLogPush('anuj@ciago-os ~/projects/'+p.slug+' $ '+rn.dataset.phRun+' '+p.slug+'\\nLocal demo — builds run in your Terminal, not here.'); b._phRender(); } return; }""",
    """      const rn=e.target.closest('[data-ph-run]'); if(rn){ const p=phSelected(); if(p) phRunAction(p, rn.dataset.phRun); return; }""",
    'run handler')
rep(
    """    const search=b.querySelector('#ph-search');
    if(search) search.oninput=()=>{
      phFilter=search.value;
      const f=phFilter.toLowerCase();
      b.querySelectorAll('[data-ph-proj]').forEach(el=>{ el.style.display=(!f||el.textContent.toLowerCase().includes(f))?'':'none'; });
    };""",
    """    const search=b.querySelector('#ph-search');
    if(search) search.oninput=()=>{
      phFilter=search.value;
      const f=phFilter.toLowerCase();
      b.querySelectorAll('[data-ph-proj]').forEach(el=>{ el.style.display=(!f||el.textContent.toLowerCase().includes(f))?'':'none'; });
    };
    const tin=b.querySelector('.ph-term-in');
    if(tin) tin.onkeydown=(e)=>{
      if(e.key==='Enter'){ const cmd=tin.value; tin.value=''; const p=phSelected(); if(p) phEnsureCwd(p); phExec(cmd); phRefreshTermLive(); }
    };""",
    'terminal input binding')

assert 'Local demo — builds run in your Terminal, not here.' not in js, 'the dead Local demo note is still present'
assert ' $ _</pre>' not in js, 'the dead prompt is still present'
assert js != orig, 'no change made'
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 47 part 2 (Project Hub live terminal + live-only links) applied to js/app.js')
