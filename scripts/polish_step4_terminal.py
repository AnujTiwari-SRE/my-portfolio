#!/usr/bin/env python3
"""Step 4: terminal tools — git + kiri + curl -s + hidden CTF.
All changes are in js/app.js (plus tests). No worker change: the localhost
nmap 9090/tcp line is printed client-side in the same format the edge
/simulated scan already returns, so the build stays in one file.
"""
P = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
s = open(P, encoding='utf-8').read()
orig = s

def rep(old, new, n=1):
    global s
    assert old in s, 'ANCHOR NOT FOUND: ' + old[:90]
    s = s.replace(old, new, n)

# ---------------------------------------------------------------- 1. state
rep(
"""function saveFlags(){ localStorage.setItem('ciago_flags', JSON.stringify(flags)); checkHackerComplete(); }""",
r"""function saveFlags(){ localStorage.setItem('ciago_flags', JSON.stringify(flags)); checkHackerComplete(); }
/* Step 4 — hidden CTF state. Separate from the Hacker Mode flags
   (ciago_flags); the CTF is its own chain and is never mentioned in
   help or the README. */
let ctf = {shadow:false,nmap:false,jwt:false,root:false};
try{ const _c=JSON.parse(localStorage.getItem('ciago_ctf')||'null'); if(_c) ctf={shadow:!!_c.shadow,nmap:!!_c.nmap,jwt:!!_c.jwt,root:!!_c.root}; }catch(e){}
function saveCtf(){ try{ localStorage.setItem('ciago_ctf', JSON.stringify(ctf)); }catch(e){} }
/* Step 4 — kiri (local demo containers) state. */
let kiriState = {containers:[],cluster:false,next:1};
try{ const _k=JSON.parse(localStorage.getItem('ciago_kiri')||'null'); if(_k) kiriState={containers:_k.containers||[],cluster:!!_k.cluster,next:_k.next||1}; }catch(e){}
function saveKiri(){ try{ localStorage.setItem('ciago_kiri', JSON.stringify(kiriState)); }catch(e){} }
/* Step 4 — git clones (VFS folders under ~/projects/<slug>). */
let gitClones = [];
try{ const _g=JSON.parse(localStorage.getItem('ciago_git_clones')||'null'); if(Array.isArray(_g)) gitClones=_g; }catch(e){}
function saveGitClones(){ try{ localStorage.setItem('ciago_git_clones', JSON.stringify(gitClones)); }catch(e){} }
/* Step 4 — the CTF token. A real decodable JWT (decode-only, like the
   jwt command); its payload names the next step. */
const CTF_JWT='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdGVwIjoibm1hcCBsb2NhbGhvc3QiLCJwb3J0Ijo5MDkwfQ.Y2lhZ28tY3RmLWRlbW8';"""
)

# ---------------------------------------------------------------- 2. VFS /etc
rep(
""" '/etc': ['hostname','hosts','resolv.conf','fstab','os-release','passwd','group','timezone','locale.conf','sudoers','ssh','nginx','systemd'],""",
""" '/etc': ['hostname','hosts','resolv.conf','fstab','os-release','passwd','shadow.bak','group','timezone','locale.conf','sudoers','ssh','nginx','systemd'],"""
)

# ---------------------------------------------------------------- 3. fileList: clones
rep(
"""function fileList(path){
  if(path==='/home/anuj/.ssh') return SSH_KEYS?['id_'+SSH_KEYS.type, 'id_'+SSH_KEYS.type+'.pub']:[];""",
"""function fileList(path){
  gitClonesEnsure();
  if(path==='/home/anuj/.ssh') return SSH_KEYS?['id_'+SSH_KEYS.type, 'id_'+SSH_KEYS.type+'.pub']:[];"""
)
rep(
"""  if(path==='/home/anuj/projects') return D.projects.map(p=>p.slug+'.md');""",
"""  if(path==='/home/anuj/projects') return D.projects.map(p=>p.slug+'.md').concat(gitClones);"""
)

# ---------------------------------------------------------------- 4. fileContent: shadow.bak + clone README
rep(
r"""  if(path==='/etc'&&name==='passwd') return 'root:x:0:0:root:/root:/bin/bash\nanuj:x:1000:1000:Anuj Kumar Tiwari:/home/anuj:/bin/bash\n';""",
r"""  if(path==='/etc'&&name==='passwd') return 'root:x:0:0:root:/root:/bin/bash\nanuj:x:1000:1000:Anuj Kumar Tiwari:/home/anuj:/bin/bash\n';
  if(path==='/etc'&&name==='shadow.bak'){ if(!ctf.shadow){ ctf.shadow=true; saveCtf(); } return 'root:$6$ciago$demoNotARealHash:19700:0:99999:7:::\n# recovered backup — do not delete\n# a token was left in this file by mistake:\n# JWT: '+CTF_JWT+'\n'; }"""
)
rep(
"""  if(name.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===name);""",
r"""  if(path.indexOf('/home/anuj/projects/')===0&&name==='README.md'){ const sg=path.split('/').pop(); const pr=D.projects.find(x=>x.slug===sg); if(pr) return '# '+pr.name+'\n\n'+pr.tagline+'\n\n'+pr.description+'\n\nStack: '+pr.stack.join(', ')+'\n'+(pr.githubUrl?'Repo: '+pr.githubUrl+'\n':'')+'(local demo clone — a VFS folder with the project README, not a real git checkout)\n'; }
  if(name.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===name);"""
)

# ---------------------------------------------------------------- 5. COMMANDS: kiri + su
rep("""'scheduler','git','idor','ls -a','ls -la','calc','notes','calendar','monitor','search','music','control','dnf','ask','explain','secaudit','ssh-keygen','jwt','sha256sum','journalctl','dmesg','session','btop'];""",
"""'scheduler','git','kiri','idor','ls -a','ls -la','calc','notes','calendar','monitor','search','music','control','dnf','ask','explain','secaudit','ssh-keygen','jwt','sha256sum','journalctl','dmesg','session','btop'];""")
rep("""'echo','sudo','exit','nmap'""", """'echo','sudo','su','exit','nmap'""")

# ---------------------------------------------------------------- 6. apiNet: silent flag
rep(
r"""async function apiNet(out, tool, target){
  try{ const r=await fetch('/api/os/net',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:tool,target:target})});
    const d=await r.json();
    if(!r.ok){ print(out,'<span class="err">'+esc(d.error||('request failed ('+r.status+')'))+'</span>\n'); return; }
    print(out, esc(d.output||JSON.stringify(d))+'\n');
  }catch(e){ print(out,'<span class="err">network error: '+esc(e.message)+'</span>\n'); }
}""",
r"""async function apiNet(out, tool, target, silent){
  try{ const r=await fetch('/api/os/net',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:tool,target:target})});
    const d=await r.json();
    if(!r.ok){ if(!silent) print(out,'<span class="err">'+esc(d.error||('request failed ('+r.status+')'))+'</span>\n'); return; }
    print(out, esc(d.output||JSON.stringify(d))+'\n');
  }catch(e){ if(!silent) print(out,'<span class="err">network error: '+esc(e.message)+'</span>\n'); }
}"""
)

# ---------------------------------------------------------------- 7. git/kiri helpers (before runCmd)
rep(
"""function runCmd(out, raw){""",
r"""/* ---------- Step 4 — git / kiri / hidden CTF helpers ---------- */
function gitClonesEnsure(){ gitClones.forEach(s=>{ const p='/home/anuj/projects/'+s; if(!Object.prototype.hasOwnProperty.call(VFS,p)) VFS[p]=['README.md']; }); }
function clonableList(){ return D.projects.filter(p=>p.githubUrl).map(p=>'  '+p.slug+'  '+p.githubUrl).join('\n'); }
function gitClone(out, target){
  const norm=s=>String(s||'').toLowerCase().replace(/\.git$/,'').replace(/\/$/,'');
  let pr=D.projects.find(p=>p.slug===norm(target));
  if(!pr){ const u=norm(target); pr=D.projects.find(p=>norm(p.githubUrl)===u); }
  if(!pr){ print(out,'<span class="err">git clone: '+esc(target)+' — not a known repo.</span>\nClonable (public) repos:\n'+clonableList()+'\n'); return; }
  const url=pr.githubUrl;
  if(!url){ print(out,'<span class="err">git clone: '+pr.slug+' is private — no remote URL to clone from.</span>\nClonable (public) repos:\n'+clonableList()+'\n'); return; }
  if(gitClones.includes(pr.slug)){ print(out, pr.slug+' is already cloned at ~/projects/'+pr.slug+'\n'); return; }
  gitClones.push(pr.slug); saveGitClones(); gitClonesEnsure();
  print(out,'Cloning into \'projects/'+pr.slug+'\'...\n(local demo clone — a VFS folder with the project README, not a real git checkout)\nDone. Open it: cd ~/projects/'+pr.slug+'  or  open files\n');
}
function gitCmd(out, args){
  const sub=args[0]||'';
  const REMOTES=[['origin','https://github.com/AnujTiwari-SRE/my-portfolio'],['gitlab','https://gitlab.com/anujtiwari-sre/ciago-os-portfolio'],['bitbucket','https://bitbucket.org/anujtiwari-sre/ciago-os-portfolio']];
  if(sub==='status'){
    const renamed=Object.keys(feState.names).length, goneN=Object.keys(feState.gone).length, movedN=Object.keys(feState.moved).length, trashed=feState.trash.length;
    const lines=['On branch main','Your branch is up to date with \'origin/main\'.',''];
    const dirty=renamed+goneN+movedN+trashed+gitClones.length;
    if(!dirty){ lines.push('nothing to commit, working tree clean'); }
    else{
      if(gitClones.length){ lines.push('Untracked files:'); gitClones.forEach(s=>lines.push('  (local clone) '+s+'/')); lines.push(''); }
      if(renamed){ lines.push('Renamed:'); Object.entries(feState.names).forEach(([o,n])=>lines.push('  '+o+' -> '+n)); lines.push(''); }
      if(goneN){ lines.push('Deleted:'); Object.keys(feState.gone).forEach(o=>lines.push('  '+o)); lines.push(''); }
      if(movedN){ lines.push('Moved:'); Object.entries(feState.moved).forEach(([o,n])=>lines.push('  '+o+' -> '+n)); lines.push(''); }
      if(trashed){ lines.push('Trashed:'); feState.trash.forEach(t=>lines.push('  '+(t.full||t.orig||t.name))); lines.push(''); }
      lines.push('Changes not staged for commit (session overlay — reload to reset).');
    }
    lines.push('Projects: '+D.projects.length+' repos tracked in data/projects.json');
    print(out, lines.join('\n')+'\n'); return;
  }
  if(sub==='log'){
    if(args[1]==='--career'){ print(out, D.experience.slice().reverse().map(e=>e.period+'  '+e.role+' @ '+e.company).join('\n')+'\n'); return; }
    const lines=['Portfolio history (from the resume — real entries, no invented hashes):',''];
    D.experience.slice().reverse().forEach(e=>{ lines.push('commit '+e.company.toLowerCase().replace(/[^a-z0-9]+/g,'-')+' ('+e.period+')'); lines.push('Author: Anuj Kumar Tiwari <'+(D.profile.email||'atpay2901@gmail.com')+'>'); lines.push('    '+e.role+' @ '+e.company); if(e.points&&e.points[0]) lines.push('    '+e.points[0]); lines.push(''); });
    lines.push('Repos: '+D.projects.map(p=>p.slug).join(', '));
    print(out, lines.join('\n')+'\n'); return;
  }
  if(sub==='branch'){ print(out,'* main\n'); return; }
  if(sub==='remote'){
    if(args[1]==='-v'){ print(out, REMOTES.map(([n,u])=>n+'\t'+u+' (fetch)\n'+n+'\t'+u+' (push)').join('\n')+'\n'); return; }
    print(out, REMOTES.map(([n])=>n).join('\n')+'\n'); return;
  }
  if(sub==='diff'){
    const renamed=Object.keys(feState.names), gone=Object.keys(feState.gone), moved=Object.keys(feState.moved);
    if(!renamed.length&&!gone.length&&!moved.length&&!feState.trash.length&&!gitClones.length){ print(out,'no changes\n'); return; }
    const lines=[];
    renamed.forEach(o=>lines.push('diff --git a/'+o+' b/'+feState.names[o]+'\nrename from '+o+'\nrename to '+feState.names[o]));
    gone.forEach(o=>lines.push('diff --git a/'+o+' b/'+o+'\ndeleted file '+o));
    moved.forEach(o=>lines.push('diff --git a/'+o+' b/'+feState.moved[o]+'\nrename from '+o+'\nrename to '+feState.moved[o]));
    feState.trash.forEach(t=>lines.push('diff --git a/'+(t.full||t.orig||t.name)+' b/'+(t.full||t.orig||t.name)+'\ndeleted file '+(t.full||t.orig||t.name)+' (trashed)'));
    gitClones.forEach(s=>lines.push('diff --git a/projects/'+s+' b/projects/'+s+'\nnew file (local clone, untracked) '+s+'/'));
    print(out, lines.join('\n')+'\n'); return;
  }
  if(sub==='clone'){ const target=args[1]; if(!target){ print(out,'usage: git clone <project-slug|url>\nClonable (public) repos:\n'+clonableList()+'\n'); return; } gitClone(out, target); return; }
  print(out,'usage: git status | git log [--career] | git branch | git remote -v | git diff | git clone <project-slug|url>\n');
}
function kiriLogsFor(c){
  const base=String(c.image||'').split(':')[0];
  const map={
    'ciago-os':['ciago-os: edge up — TLS 1.3, KV ciago-os-assets','ciago-os: guestbook: entries loaded','ciago-os: listening on :8787'],
    'covestack-cloud':['covestack: control plane up','covestack: node local registered','covestack: 0 droplets running'],
    'local-ci':['local-ci: runner ready','local-ci: no jobs queued','local-ci: diff engine idle'],
    'linux-perf-doctor':['perf-doctor: reading /proc + PSI','perf-doctor: no pressure detected','perf-doctor: diagnosis complete']
  };
  const lines=map[base]||[base+': container started',base+': ready',base+': listening'];
  return lines.map(l=>c.id+'  '+l).join('\n');
}
function kiriCmd(out, args){
  const sub=args[0]||'';
  const images=['ciago-os:latest'].concat(D.projects.map(p=>p.slug+':latest'));
  const findC=q=>kiriState.containers.find(c=>c.id===q||c.name===q);
  if(sub==='ps'){
    const run=kiriState.containers.filter(c=>c.status==='running');
    const stopped=kiriState.containers.filter(c=>c.status!=='running').length;
    if(!run.length){ print(out,'(no containers running — local demo containers only)'+(stopped?' — '+stopped+' stopped':'')+'\nTry: kiri run ciago-os\n'); return; }
    print(out,'CONTAINER ID   NAME                  IMAGE                    STATUS\n'+run.map(c=>c.id.padEnd(15,' ')+c.name.padEnd(22,' ')+c.image.padEnd(25,' ')+c.status).join('\n')+'\n(local demo containers — they run in this tab only)\n'); return;
  }
  if(sub==='images'){
    print(out,'REPOSITORY           TAG\n'+images.map(i=>{ const [r,t]=i.split(':'); return r.padEnd(21,' ')+t; }).join('\n')+'\n(local images — built from the real project list in data/projects.json)\n'); return;
  }
  if(sub==='run'){
    const imgRaw=args[1];
    if(!imgRaw){ print(out,'usage: kiri run <image> — try: kiri run ciago-os\nImages: '+images.join(', ')+'\n'); return; }
    const img=imgRaw.includes(':')?imgRaw:imgRaw+':latest';
    if(!images.includes(img)){ print(out,'<span class="err">kiri run: image not found: '+esc(imgRaw)+'</span>\nImages: '+images.join(', ')+'\n'); return; }
    const n=kiriState.next++;
    const id='c'+n;
    const name=img.split(':')[0]+'-'+n;
    kiriState.containers.push({id:id, name:name, image:img, status:'running', started:Date.now()});
    saveKiri();
    print(out,id+'  '+name+'  ('+img+') — running\n(local demo container — it runs in this tab only, no real cloud)\n'); return;
  }
  if(sub==='stop'){
    const q=args[1];
    if(!q){ print(out,'usage: kiri stop <id|name>\n'); return; }
    const c=findC(q);
    if(!c){ print(out,'<span class="err">kiri stop: no such container: '+esc(q)+'</span>\n'); return; }
    c.status='stopped'; saveKiri();
    print(out,c.id+'  '+c.name+' — stopped\n'); return;
  }
  if(sub==='logs'){
    const q=args[1];
    if(!q){ print(out,'usage: kiri logs <id|name>\n'); return; }
    const c=findC(q);
    if(!c){ print(out,'<span class="err">kiri logs: no such container: '+esc(q)+'</span>\n'); return; }
    print(out, kiriLogsFor(c)+'\n(local demo container — logs are simulated)\n'); return;
  }
  if(sub==='k8s'){
    if(args[1]==='status'){
      if(!kiriState.cluster){ print(out,'CoveStack local cluster: DOWN\nRun: kiri k8s up\n'); return; }
      const run=kiriState.containers.filter(c=>c.status==='running');
      print(out,'CoveStack local cluster: UP (control plane: covestack-cloud)\nNodes: 1 (local, this tab)\nPods: '+run.length+' running'+(run.length?(' — '+run.map(c=>c.name).join(', ')):'')+'\n(local demo cluster — no real cloud)\n'); return;
    }
    if(args[1]==='up'){
      if(kiriState.cluster){ print(out,'CoveStack local cluster is already up.\n'); return; }
      kiriState.cluster=true; saveKiri();
      print(out,'CoveStack local cluster is up.\nControl plane: covestack-cloud (local demo)\nNode: local (this tab) — 1 node, 0 pods yet. Run: kiri run ciago-os\n'); return;
    }
    print(out,'usage: kiri k8s status | kiri k8s up\n'); return;
  }
  print(out,'usage: kiri ps | kiri images | kiri run <image> | kiri stop <id|name> | kiri logs <id|name> | kiri k8s status|up\n(local demo containers — they run in this tab only)\n');
}
function runCmd(out, raw){"""
)

# ---------------------------------------------------------------- 8. help text
rep("git log --career, idor, sudo, sudo su, exit",
    "git status|log|branch|remote -v|diff|clone <repo>, idor, sudo, sudo su, su root, exit")
rep("curl ifconfig.me, curl -I &lt;url&gt;, systemctl",
    "curl ifconfig.me, curl -I &lt;url&gt;, curl -s &lt;url&gt;, curl &lt;url&gt;, systemctl")
rep("matrix, hack, defend, btop",
    "matrix, hack, defend, kiri ps|images|run|stop|logs|k8s, btop")

# ---------------------------------------------------------------- 9. cd: ensure clone folders
rep("    case 'cd': { const dest=(arg||'')",
    "    case 'cd': { gitClonesEnsure(); const dest=(arg||'')")

# ---------------------------------------------------------------- 10. nmap localhost -> 9090
rep(
"""    case 'nmap': { const host=arg||'localhost'; apiNet(out,'nmap',host); break; }""",
r"""    case 'nmap': { const host=(arg||'localhost').toLowerCase();
      if(host==='localhost'||host==='127.0.0.1'||host==='ciago.local'||host==='::1'){
        if(!ctf.nmap){ ctf.nmap=true; saveCtf(); }
        print(out,'Starting Nmap 7.94 ( https://nmap.org )\nNmap scan report for localhost (127.0.0.1)\nHost is up (0.00042s latency).\n\nPORT     STATE SERVICE\n22/tcp   open  ssh\n80/tcp   open  http-portfolio\n443/tcp  open  https\n8080/tcp open  projects-api\n9090/tcp open  ctf-service\n\nNmap done: 1 IP address (1 host up) scanned in 0.42 seconds\nNote: simulated scan — no real packets sent.\n'); break;
      }
      apiNet(out,'nmap',arg||'localhost'); break; }"""
)

# ---------------------------------------------------------------- 11. curl: -s + plain URL
rep(
"""      if(arg.indexOf('-I ')===0||arg.indexOf('--head ')===0){ const u=arg.replace(/^(-I|--head)\\s+/,'').trim(); if(!u){ print(out,'usage: curl -I <url>\\n'); break; } apiNet(out,'curl',u); break; }
      print(out,'usage: curl ifconfig.me | curl -I <url>\\n'); break; }""",
r"""      if(arg.indexOf('-I ')===0||arg.indexOf('--head ')===0){ const u=arg.replace(/^(-I|--head)\s+/,'').trim(); if(!u){ print(out,'usage: curl -I <url>\n'); break; } apiNet(out,'curl',u); break; }
      if(arg.indexOf('-s ')===0||arg==='-s'){ const u=arg.replace(/^-s\s*/,'').trim(); if(!u){ break; }
        if(u==='ifconfig.me'||u==='ifconfig.me/ip'||u==='https://ifconfig.me'||u==='https://ifconfig.me/ip'){ fetch('/api/os/ip').then(r=>r.json()).then(d=>{ if(d.ip) print(out, d.ip+'\n'); }).catch(()=>{}); break; }
        apiNet(out,'curl',u,true); break; }
      if(arg){ apiNet(out,'curl',arg); break; }
      print(out,'usage: curl ifconfig.me | curl -I <url> | curl -s <url> | curl <url>\n'); break; }"""
)

# ---------------------------------------------------------------- 12. jwt: CTF token detection
rep(
"""      let html='Header:\\n'+esc(JSON.stringify(d.h,null,2))+'\\n\\nPayload:\\n'+esc(JSON.stringify(d.p,null,2))+'\\n';""",
r"""      let html='Header:\n'+esc(JSON.stringify(d.h,null,2))+'\n\nPayload:\n'+esc(JSON.stringify(d.p,null,2))+'\n';
      if(d.p&&d.p.step==='nmap localhost'&&d.p.port===9090){ if(!ctf.jwt){ ctf.jwt=true; saveCtf(); } html+='<span class="ok">Token decoded — this is the CTF token.</span>\nNext: the service on 9090/tcp trusts only root. Become root to finish.\n'; }"""
)

# ---------------------------------------------------------------- 13. git/kiri/su cases
rep(
"""    case 'git': if(raw.includes('log')){ print(out, D.experience.slice().reverse().map(e=>e.period+'  '+e.role+' @ '+e.company).join('\\n')+'\\n'); } else print(out,'usage: git log --career\\n'); break;""",
r"""    case 'git': gitCmd(out, args); break;
    case 'kiri': kiriCmd(out, args); break;
    case 'su': {
      const target=(arg||'root').trim();
      if(target!=='root'){ print(out,'<span class="err">su: unknown user: '+esc(target)+'</span>\n'); break; }
      if(!ctf.shadow){ print(out,'su: root needs proof — something was left in /etc. Find it first.\n'); break; }
      if(!ctf.nmap){ print(out,'su: a service is listening on this box. Find the open port first.\n'); break; }
      if(!ctf.jwt){ print(out,'su: decode the token you found — it names the next step.\n'); break; }
      termRoot=true; ctf.root=true; saveCtf(); setTermTitle();
      setWallpaper('assassin');
      print(out,'<span class="ok">ROOT — Ciago OS CTF complete. You are now root@ciago.</span>\nSecret wallpaper unlocked: Cyber Assassin.\n');
      break; }"""
)

assert s != orig
open(P, 'w', encoding='utf-8').write(s)
print('Step 4 patch applied')
