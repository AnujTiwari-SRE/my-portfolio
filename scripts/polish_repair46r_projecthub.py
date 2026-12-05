#!/usr/bin/env python3
"""Repair 46 revised, Part 2 — Project Hub replaces CoveStack as an app.

Registration (exact anchors) + the new openProjectHub() + covestackMount()
refactor. Part 1 (browser own-origin) is untouched. Does NOT commit/push.
Run: python3 scripts/polish_repair46r_projecthub.py
"""
import io, sys

P = 'js/app.js'
s = io.open(P, encoding='utf-8').read()
orig = s

def rep(old, new, n=1):
    global s
    assert s.count(old) == n, 'anchor not found exactly %d time(s): %r (found %d)' % (n, old[:90], s.count(old))
    s = s.replace(old, new)

# --- Registration (exact anchors from the task) ---
rep("covestack:['#22D3EE','#0E7490']", "projecthub:['#22D3EE','#0E7490']")
rep("covestack:'droplet'", "projecthub:'code'")
rep("['CoveStack','covestack','covestack']", "['Project Hub','projecthub','projecthub']")
rep("if(id==='covestack') return openCoveStack();", "if(id==='projecthub') return openProjectHub();")
rep("'browser','dbstudio','covestack','pdf'", "'browser','dbstudio','projecthub','covestack','pdf'")
rep('browser, dbstudio, covestack, pdf', 'browser, dbstudio, projecthub, covestack, pdf')
rep(r"""case 'covestack': openCoveStack(); print(out,'Opened CoveStack.\n'); break;""",
    r"""case 'projecthub': case 'covestack': openProjectHub(); print(out,'Opened Project Hub.\n'); break;""")

HUB = r'''
/* ---------- Repair 46 revised — Project Hub (replaces CoveStack as an app;
   CoveStack lives on as the Environments & Docker tab). Real data only:
   D.projects (data/projects.json). No invented builds, ports, CPU/RAM or
   commit history — anything unmeasured shows "—" with an honest note. ---------- */
let phTab='projects', phSel=null, phFilter='', phLog=[];
function phProjects(){ return D.projects||[]; }
function phSelected(){
  const list=phProjects();
  return list.find(x=>x.slug===phSel)||list[0]||null;
}
function phLogPush(line){ phLog.push(line); if(phLog.length>40) phLog=phLog.slice(-40); }
function phProjectHTML(p){
  const repo=p.githubUrl||null;
  const stack=(p.stack||[]).map(x=>'<span class="ph-chip">'+esc(x)+'</span>').join('');
  const log=phLog.length? phLog.map(l=>esc(l)).join('\n') : 'No commands yet — Run, Build or Debug appends here.\nLocal demo — builds run in your Terminal, not here.';
  return '<h2 class="ph-title">Project: '+esc(p.name)+' <span class="ph-badge">'+esc(p.visibility||'—')+'</span></h2>'
    +'<p class="ph-tagline">'+esc(p.tagline||'')+'</p>'
    +'<p>'+esc(p.description||'')+'</p>'
    +'<div class="ph-chips">'+stack+'</div>'
    +'<p class="ph-links">Live: '+(p.liveUrl?'<a href="#" data-ph-open="'+esc(p.liveUrl)+'">'+esc(p.liveUrl)+'</a>':'—')+' · Repo: '+(repo?'<a href="#" data-ph-open="'+esc(repo)+'">'+esc(repo)+'</a>':'—')+'</p>'
    +'<div class="ph-actions"><button class="btn" data-ph-run="run">Run Project</button><button class="btn" data-ph-run="build">Build</button><button class="btn" data-ph-run="debug">Debug</button><button class="btn ghost" data-ph-act="vscode">Open in VS Code</button><button class="btn ghost" data-ph-act="termhere">Open in Terminal</button></div>'
    +'<div class="ph-status"><div><span class="muted">Git:</span> '+(repo?'<a href="#" data-ph-open="'+esc(repo)+'">'+esc(repo)+'</a>':'— no public repo link')+'</div>'
    +'<div><span class="muted">Last Build:</span> — <span class="muted">(local demo — no build history in this tab)</span></div>'
    +'<div><span class="muted">Port:</span> — <span class="muted">(local demo)</span></div>'
    +'<div><span class="muted">CPU / RAM:</span> — <span class="muted">(local demo — not measured per project)</span></div></div>'
    +'<div class="ph-grid"><div class="ph-card"><h3>Git Source Control</h3>'
    +'<p>Remote: '+(repo?'<a href="#" data-ph-open="'+esc(repo)+'">'+esc(repo)+'</a>':'— no public repo link')+'</p>'
    +'<p class="muted">Commit history lives in the repository — open it to see the real commits.</p>'
    +(repo?'<p><button class="btn small" data-ph-open="'+esc(repo)+'">Open repository</button></p>':'')
    +'</div><div class="ph-card"><h3>Integrated Build Terminal</h3><pre class="ph-term">'+log+'\nanuj@ciago-os ~/projects/'+esc(p.slug)+' $ _</pre></div></div>'
    +'<div class="ph-card"><h3>Project Assets &amp; Quick Access</h3><div class="ph-assets">'
    +'<button class="ph-asset" data-ph-asset="/home/anuj/projects">'+esc(p.slug)+'.md</button>'
    +'<button class="ph-asset" data-ph-asset="/home/anuj/projects/'+esc(p.slug)+'">README.md</button>'
    +'</div><p class="muted">Real files in the File Manager — '+esc(p.slug)+'.md lives in /home/anuj/projects, README.md in /home/anuj/projects/'+esc(p.slug)+'.</p></div>';
}
function phPackagesHTML(){
  return '<h2 class="ph-title">Package Management</h2><p class="muted">The real stacks of all '+phProjects().length+' projects — from data/projects.json.</p>'
    +phProjects().map(p=>'<div class="ph-card"><b>'+esc(p.name)+'</b> <span class="muted">'+esc(p.slug)+'</span><div class="ph-chips">'+(p.stack||[]).map(x=>'<span class="ph-chip">'+esc(x)+'</span>').join('')+'</div></div>').join('');
}
function phGitHTML(){
  return '<h2 class="ph-title">Git &amp; Repos</h2><p class="muted">Real repository and live links for all projects. Osier is private on GitLab and campus-meet has no public repo — both show —, never an invented link.</p>'
    +'<table class="ph-table"><thead><tr><th>Project</th><th>Repository</th><th>Live</th></tr></thead><tbody>'
    +phProjects().map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+(p.githubUrl?'<a href="#" data-ph-open="'+esc(p.githubUrl)+'">'+esc(p.githubUrl)+'</a>':'— no public repo link')+'</td><td>'+(p.liveUrl?'<a href="#" data-ph-open="'+esc(p.liveUrl)+'">'+esc(p.liveUrl)+'</a>':'—')+'</td></tr>').join('')
    +'</tbody></table>';
}
function phCicdHTML(){
  return '<h2 class="ph-title">CI/CD Actions</h2><p class="muted">The real deploy pipeline that ships this site — nothing here is simulated.</p>'
    +'<div class="ph-card"><b>Deploy Ciago OS to Cloudflare Workers</b><p>GitHub Actions · AnujTiwari-SRE/my-portfolio</p>'
    +'<p>Last known deploy: <b>Repair 45</b> · run <b>47530768825</b> · <b>success</b></p>'
    +'<p><button class="btn small" data-ph-open="https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47530768825">Open run 47530768825 in the Browser</button></p></div>';
}
/* Pure render of the whole hub body for a given state — openProjectHub wires
   events around it, and the Node runtime check calls it directly. */
function projectHubHTML(tab, sel, filter){
  const list=phProjects();
  const f=(filter||'').toLowerCase();
  const shown=list.filter(p=>!f||p.name.toLowerCase().includes(f)||p.slug.includes(f)||(p.stack||[]).join(' ').toLowerCase().includes(f));
  const p=list.find(x=>x.slug===sel)||list[0]||null;
  const nodes=covestackNodes();
  const tabs=[['projects','Active Projects','Active Projects'],['env','Environments & Docker','Environments'],['packages','Package Management','Packages'],['git','Git & Repos','Git'],['cicd','CI/CD Actions','CI/CD Actions']];
  let main='';
  if(tab==='env') main='<div id="ph-env"></div>';
  else if(tab==='packages') main=phPackagesHTML();
  else if(tab==='git') main=phGitHTML();
  else if(tab==='cicd') main=phCicdHTML();
  else main=p?phProjectHTML(p):'<p class="muted">No projects in data/projects.json.</p>';
  return '<div class="ph-wrap">'
    +'<div class="ph-tabs">'+tabs.map(([id,full,short])=>'<button class="ph-tab'+(tab===id?' on':'')+'" data-ph-tab="'+id+'"><span class="ph-tab-full">'+full+'</span><span class="ph-tab-short">'+short+'</span></button>').join('')+'</div>'
    +'<div class="ph-toolbar"><button class="btn small" data-ph-act="new">New Project</button><button class="btn small" data-ph-act="import">Import Git Repo</button><button class="btn small" data-ph-act="term">Terminal Shell</button><button class="btn small" data-ph-act="sync">Sync All</button><input id="ph-search" placeholder="Search projects..." value="'+esc(filter||'')+'"></div>'
    +'<select id="ph-proj-sel">'+list.map(x=>'<option value="'+esc(x.slug)+'"'+(p&&x.slug===p.slug?' selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select>'
    +'<div class="ph-body"><aside class="ph-side">'
    +'<h3>Starred Projects</h3><p class="muted">No projects starred in this demo.</p>'
    +'<h3>Recent Projects</h3><div class="ph-list">'
    +(shown.length? shown.map(x=>'<button class="ph-proj'+(p&&x.slug===p.slug?' on':'')+'" data-ph-proj="'+esc(x.slug)+'"><b>'+esc(x.name)+'</b><span>'+esc((x.stack||[]).join(' / '))+'</span></button>').join('') : '<p class="muted">No projects match "'+esc(filter||'')+'".</p>')
    +'</div><h3>Server Environments</h3><div class="ph-envs">'
    +'<div><b>k3d cluster</b> — '+(nodes.up?'UP (local, this tab)':'DOWN — run kiri k8s up in the Terminal')+'</div>'
    +'<div><b>CoveStack control plane</b> — covestack-cloud (local demo)</div>'
    +'</div></aside><div class="ph-main">'+main+'</div></div></div>';
}
function openProjectHub(tab){
  if(tab) phTab=tab;
  const win=openWindow('projecthub','Project Hub','');
  const b=win.querySelector('.win-body');
  b.classList.add('ph-body-wrap');
  const render=()=>{
    b.innerHTML=projectHubHTML(phTab, phSel, phFilter);
    if(phTab==='env'){ const env=b.querySelector('#ph-env'); if(env) covestackMount(env); }
    const sel=b.querySelector('#ph-proj-sel');
    if(sel) sel.onchange=()=>{ phSel=sel.value; render(); };
    const search=b.querySelector('#ph-search');
    if(search) search.oninput=()=>{
      phFilter=search.value;
      const f=phFilter.toLowerCase();
      b.querySelectorAll('[data-ph-proj]').forEach(el=>{ el.style.display=(!f||el.textContent.toLowerCase().includes(f))?'':'none'; });
    };
  };
  b._phRender=render;
  if(!b.dataset.phBound){
    b.dataset.phBound='1';
    b.addEventListener('click', e=>{
      const t=e.target.closest('[data-ph-tab]'); if(t){ phTab=t.dataset.phTab; b._phRender(); return; }
      const pr=e.target.closest('[data-ph-proj]'); if(pr){ phSel=pr.dataset.phProj; b._phRender(); return; }
      const op=e.target.closest('[data-ph-open]'); if(op){ e.preventDefault(); dbOpenUrlInBrowser(op.dataset.phOpen); return; }
      const as=e.target.closest('[data-ph-asset]'); if(as){ openFiles(as.dataset.phAsset); return; }
      const rn=e.target.closest('[data-ph-run]'); if(rn){ const p=phSelected(); if(p){ phLogPush('anuj@ciago-os ~/projects/'+p.slug+' $ '+rn.dataset.phRun+' '+p.slug+'\nLocal demo — builds run in your Terminal, not here.'); b._phRender(); } return; }
      const ac=e.target.closest('[data-ph-act]'); if(ac){ const a=ac.dataset.phAct;
        if(a==='new'){ toast('Projects are defined in data/projects.json — add one there and redeploy.'); }
        else if(a==='import'){ openTerminal(); toast('Type git clone <repo> in the Terminal to import a repository.'); }
        else if(a==='term'){ openTerminal(); }
        else if(a==='sync'){ b._phRender(); toast('Project Hub synced from data/projects.json.'); }
        else if(a==='vscode'){ toast('VS Code is not part of Ciago OS — opening the project folder in Files instead.'); openFiles('/home/anuj/projects'); }
        else if(a==='termhere'){ openTerminal(); const out=document.querySelector('#term-out'); if(out){ print(out, kaliPromptHTML(cwd,termRoot)+'cd /home/anuj/projects\n'); runCmd(out,'cd /home/anuj/projects'); out.scrollTop=out.scrollHeight; } }
        return; }
    });
  }
  render();
}

'''

rep("/* ---------- Step 5 — CoveStack (mini cloud control plane, local demo) ---------- */",
    HUB + "/* ---------- Step 5 — CoveStack (mini cloud control plane, local demo) ---------- */")

# --- Refactor openCoveStack into covestackMount(b) + alias ---
rep("""function openCoveStack(){
  const win=openWindow('covestack','CoveStack','');
  const b=win.querySelector('.win-body');
  let detailId=null;""",
"""/* Repair 46 revised: the CoveStack control plane now lives inside the
   Project Hub (Environments & Docker tab). covestackMount renders the same
   summary strip / droplets / k3d nodes / VPC / Health into any container;
   openCoveStack stays as an alias that opens the hub on that tab. */
function covestackMount(b){
  let detailId=null;""")

rep("""  render();
}

/* ---------- Step 5 — PDF viewer""",
"""  render();
}
function openCoveStack(){ openProjectHub('env'); }

/* ---------- Step 5 — PDF viewer""")

assert s != orig, 'no changes made'
io.open(P, 'w', encoding='utf-8').write(s)
print('projecthub: patched js/app.js')
