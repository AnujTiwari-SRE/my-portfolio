#!/usr/bin/env python3
"""v19 E3 patch: terminal commands + client wiring for the 7 features.
dnf / ask / explain / secaudit / ssh-keygen / jwt / sha256sum /
journalctl / dmesg / session share / changelog, ~/.ssh VFS,
Copilot popover, Share Workspace + What's New QS pills, snapshot
restore on load, .desktop shortcut opening.
"""
import re

js = open('js/app.js').read()

def rep(s, old, new, what):
    assert old in s, what + ' not found'
    return s.replace(old, new, 1)

# ============ A. SSH keys VFS ============
old = "function fileList(path){\n  if(path==='/home/anuj/projects') return D.projects.map(p=>p.slug+'.md');"
new = ("let SSH_KEYS=null;\n"
       "try{ SSH_KEYS=JSON.parse(localStorage.getItem('ciago_ssh')||'null'); }catch(e){ SSH_KEYS=null; }\n"
       "function saveSsh(){ try{ localStorage.setItem('ciago_ssh', JSON.stringify(SSH_KEYS)); }catch(e){} }\n"
       "function fileList(path){\n"
       "  if(path==='/home/anuj/.ssh') return SSH_KEYS?['id_'+SSH_KEYS.type, 'id_'+SSH_KEYS.type+'.pub']:[];\n"
       "  if(path==='/home/anuj/projects') return D.projects.map(p=>p.slug+'.md');")
js = rep(js, old, new, 'SSH_KEYS + fileList .ssh')

old = " '/home/anuj': ['about.txt','instruction.txt','experience.log','skills.json','stats.txt','education.txt','contact.txt','resume.md','Anuj_Resume.pdf','.flag.txt','projects','experience','skills'],"
new = " '/home/anuj': ['about.txt','instruction.txt','experience.log','skills.json','stats.txt','education.txt','contact.txt','resume.md','Anuj_Resume.pdf','.flag.txt','.ssh','projects','experience','skills'],"
js = rep(js, old, new, 'VFS .ssh dir')

old = "      if(long){ const lines=list.map(f=>{ const isDir=!f.includes('.')||f==='projects'||f==='experience'||f==='skills';"
new = "      if(long){ const lines=list.map(f=>{ const isDir=!f.includes('.')||f==='projects'||f==='experience'||f==='skills'||f==='.ssh';"
js = rep(js, old, new, 'ls .ssh isDir')

old = "function fileContent(name, path){\n  if(path.indexOf('/home/anuj/Desktop')===0){"
new = ("function fileContent(name, path){\n"
       "  if(path==='/home/anuj/.ssh'){ if(!SSH_KEYS) return '(empty file)'; if(name==='id_'+SSH_KEYS.type) return SSH_KEYS.priv; if(name==='id_'+SSH_KEYS.type+'.pub') return SSH_KEYS.pub; return '(empty file)'; }\n"
       "  if(path.indexOf('/home/anuj/Desktop')===0){")
js = rep(js, old, new, 'fileContent .ssh')

old = "      else if(dest==='/home/anuj/Desktop'||arg==='Desktop'){ cwd='/home/anuj/Desktop'; }"
new = ("      else if(dest==='/home/anuj/Desktop'||arg==='Desktop'){ cwd='/home/anuj/Desktop'; }\n"
       "      else if(dest==='/home/anuj/.ssh'||arg==='.ssh'){ cwd='/home/anuj/.ssh'; }")
js = rep(js, old, new, 'cd .ssh')
print('SSH VFS')

# ============ B. crypto helpers (before runCmd) ============
anchor = "async function apiNet(out, tool, target){"
assert anchor in js, 'apiNet anchor not found'
helpers = r'''
function b64urlToBytes(s){ s=String(s||'').replace(/-/g,'+').replace(/_/g,'/'); while(s.length%4) s+='='; const bin=atob(s); const b=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) b[i]=bin.charCodeAt(i); return b; }
function b64urlEncode(bytes){ let bin=''; bytes.forEach(b=>bin+=String.fromCharCode(b)); return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
function b64Encode(bytes){ let bin=''; bytes.forEach(b=>bin+=String.fromCharCode(b)); return btoa(bin); }
function sshStr(s){ const b=typeof s==='string'?new TextEncoder().encode(s):s; const out=new Uint8Array(4+b.length); new DataView(out.buffer).setUint32(0,b.length); out.set(b,4); return out; }
function sshConcat(parts){ const len=parts.reduce((a,p)=>a+p.length,0); const out=new Uint8Array(len); let o=0; parts.forEach(p=>{ out.set(p,o); o+=p.length; }); return out; }
function pemWrap(label, der){ const b=b64Encode(new Uint8Array(der)); const lines=[]; for(let i=0;i<b.length;i+=64) lines.push(b.slice(i,i+64)); return '-----BEGIN '+label+'-----\n'+lines.join('\n')+'\n-----END '+label+'-----\n'; }
function randomart(bytes, label){
  const W=17, H=9, g=Array.from({length:H},()=>Array(W).fill(0));
  let x=8, y=4;
  for(const b of bytes){ for(let s=0;s<4;s++){ const v=(b>>(s*2))&3; x+=(v&1)?1:-1; y+=(v&2)?1:-1; x=Math.max(0,Math.min(W-1,x)); y=Math.max(0,Math.min(H-1,y)); g[y][x]++; } }
  const chars=' .o+=*BOX@%&#/^';
  const top='+--['+label+']'+'-'.repeat(Math.max(0,13-label.length))+'+';
  const lines=[top];
  for(let r=0;r<H;r++){ let row='|'; for(let c=0;c<W;c++){ if(r===4&&c===8) row+='S'; else if(r===y&&c===x) row+='E'; else row+=chars[Math.min(g[r][c],15)]; } row+='|'; lines.push(row); }
  lines.push('+----[SHA256]-----+');
  return lines.join('\n');
}
async function sha256Hex(str){ const d=await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)); return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join(''); }
async function genSshKey(type){
  const isEd = type!=='ecdsa';
  const key = isEd
    ? await crypto.subtle.generateKey({name:'Ed25519'}, true, ['sign','verify'])
    : await crypto.subtle.generateKey({name:'ECDSA', namedCurve:'P-256'}, true, ['sign','verify']);
  const pubDer = new Uint8Array(await crypto.subtle.exportKey('spki', key.publicKey));
  const privDer = await crypto.subtle.exportKey('pkcs8', key.privateKey);
  let blob, label;
  if(isEd){ const raw=pubDer.slice(pubDer.length-32); blob=sshConcat([sshStr('ssh-ed25519'), sshStr(raw)]); label='ED25519 256'; }
  else { const point=pubDer.slice(pubDer.length-65); blob=sshConcat([sshStr('ecdsa-sha2-nistp256'), sshStr('nistp256'), sshStr(point)]); label='ECDSA 256'; }
  const fpBytes = new Uint8Array(await crypto.subtle.digest('SHA-256', blob));
  const fp = 'SHA256:' + b64Encode(fpBytes).replace(/=+$/,'');
  const pub = (isEd?'ssh-ed25519 ':'ecdsa-sha2-nistp256 ') + b64Encode(blob) + ' anuj@ciago';
  const priv = pemWrap('PRIVATE KEY', privDer);
  return { type: isEd?'ed25519':'ecdsa', pub, priv, fp, art: randomart(fpBytes, label) };
}
function jwtDecode(tok){
  const parts=String(tok||'').split('.');
  if(parts.length!==3) return null;
  try{ const h=JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0]))); const p=JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1]))); return {h,p,sig:parts[2]}; }catch(e){ return null; }
}
function copyText(t){
  if(navigator.clipboard&&navigator.clipboard.writeText) return navigator.clipboard.writeText(t).catch(()=>{});
  const ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); }catch(e){} ta.remove(); return Promise.resolve();
}
function collectDesktopState(){
  const wins=Object.entries(windows).filter(([id,el])=>el.style.display!=='none').map(([id,el])=>({id, x:el.offsetLeft, y:el.offsetTop, w:el.offsetWidth, h:el.offsetHeight, max:el.classList.contains('max')}));
  return { v:1, theme: document.body.dataset.theme||'fedora', bg:(bgSettings&&bgSettings.style)||'itachi', conky: conkyOn(), wins, t: Date.now() };
}
async function shareWorkspace(out){
  const state=collectDesktopState();
  const fallback=async()=>{
    const h=b64urlEncode(new TextEncoder().encode(JSON.stringify(state)));
    const url=location.origin+location.pathname+'#snapshot='+h;
    await copyText(url);
    if(out) print(out, 'Snapshot saved in the link (no edge KV bound).\nShare this URL:\n'+esc(url)+'\n');
    notify({title:'Workspace shared', body:'Link copied to clipboard.', icon:'code', category:'system'});
    return url;
  };
  try{
    const r=await fetch('/api/os/snapshot',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({state})});
    const d=await r.json();
    if(d.ok){ const url=location.origin+d.url; await copyText(url);
      if(out) print(out, 'Workspace snapshot saved (7-day link):\n'+esc(url)+'\n');
      notify({title:'Workspace shared', body:url, icon:'code', category:'system'});
      return url;
    }
    if(d.error==='no-kv') return fallback();
    if(out) print(out, '<span class="err">share failed: '+esc(d.error||'unknown')+'</span>\n');
    return null;
  }catch(e){ return fallback(); }
}
async function maybeRestoreSnapshot(){
  let state=null;
  const m=location.pathname.match(/^\/s\/([A-Za-z0-9]+)/);
  if(m){ try{ const r=await fetch('/api/os/snapshot?id='+m[1]); const d=await r.json(); if(d.ok) state=d.state; }catch(e){} }
  else if(location.hash.startsWith('#snapshot=')){ try{ state=JSON.parse(new TextDecoder().decode(b64urlToBytes(location.hash.slice(10)))); }catch(e){} }
  if(!state||!Array.isArray(state.wins)) return;
  if(state.theme){ document.body.dataset.theme=state.theme; try{ localStorage.setItem('ciago_theme', state.theme); }catch(e){} }
  if(state.bg){ bgSettings.style=state.bg; saveBgSettings(); applyBackground(); }
  if(state.conky!==undefined) setConky(!!state.conky);
  let n=0;
  for(const w of state.wins){
    try{ if(String(w.id).startsWith('proj-')) openProject(String(w.id).slice(5)); else route(w.id); }catch(e){}
    const el=windows[w.id]; if(el){ el.style.left=w.x+'px'; el.style.top=w.y+'px'; el.style.width=w.w+'px'; el.style.height=w.h+'px'; if(w.max) el.classList.add('max'); n++; }
  }
  if(n) toast('Shared workspace restored — '+n+' window(s).');
}
function whatsnewOn(){ try{ return localStorage.getItem('ciago_whatsnew')==='1'; }catch(e){ return false; } }
function setWhatsnew(on){ try{ localStorage.setItem('ciago_whatsnew', on?'1':'0'); }catch(e){} renderWhatsNew(); }
async function renderWhatsNew(){
  const el=document.getElementById('whatsnew'); if(!el) return;
  if(!whatsnewOn()){ el.style.display='none'; return; }
  el.style.display='block';
  el.innerHTML='<h3>What\'s New</h3><div class="wn-sub">Latest commits + edge health — from /api/os/feed</div><div class="wn-item">Loading…</div>';
  try{ const r=await fetch('/api/os/feed'); const d=await r.json();
    if(!d.ok) throw new Error('feed failed');
    const items=(d.commits||[]).slice(0,5).map(c=>'<div class="wn-item"><b>'+esc(c.repo)+'</b>'+esc(c.msg)+(c.date?'<span>'+esc(new Date(c.date).toLocaleDateString('en-IN',{day:'numeric',month:'short'}))+'</span>':'')+'</div>').join('')||'<div class="wn-item">No commits yet.</div>';
    const health=(d.health||[]).map(h=>'<div class="wn-item"><b>'+esc(h.name)+'</b><span>'+(h.ok?'up':'down')+' · '+esc(String(h.ms==null?'—':h.ms))+' ms</span></div>').join('');
    el.innerHTML='<h3>What\'s New</h3><div class="wn-sub">Latest commits + edge health</div>'+items+(health?'<div class="wn-sub" style="margin-top:8px">Services</div>'+health:'');
  }catch(e){ el.innerHTML='<h3>What\'s New</h3><div class="wn-sub">Could not load the feed.</div>'; }
}
function toggleCopilot(){ const p=document.getElementById('copilot-popover'); if(!p) return; if(p.style.display==='block'){ p.style.display='none'; return; } renderCopilot(); p.style.display='block'; const inp=p.querySelector('#co-input'); if(inp) inp.focus(); }
function renderCopilot(){
  const p=document.getElementById('copilot-popover'); if(!p) return;
  p.innerHTML='<h3>Copilot — ask about this portfolio</h3><div class="co-row"><input id="co-input" placeholder="Ask about projects, skills, commands…" aria-label="Ask Copilot"><button class="btn" id="co-ask">Ask</button></div><div class="co-ans" id="co-ans"></div><div class="co-hint">Try: “what projects use Rust?” · “explain dnf install” · “how do I hire Anuj?”</div>';
  const go=async()=>{
    const inp=p.querySelector('#co-input'), ans=p.querySelector('#co-ans');
    const q=(inp.value||'').trim(); if(!q) return;
    ans.textContent='Thinking…';
    try{ const r=await fetch('/api/os/ai',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:q})}); const d=await r.json();
      ans.textContent=d.ok?d.answer:('Copilot error: '+(d.error||'unknown'));
    }catch(e){ ans.textContent='Copilot is unreachable right now.'; }
  };
  p.querySelector('#co-ask').onclick=go;
  p.querySelector('#co-input').addEventListener('keydown',e=>{ if(e.key==='Enter') go(); e.stopPropagation(); });
}
async function pkgFetch(q){
  if(window.__pkgCache && Date.now()-window.__pkgCache.t < 15*60*1000 && !q) return window.__pkgCache.data;
  const r=await fetch('/api/os/pkg'+(q?'?q='+encodeURIComponent(q):'')); const d=await r.json();
  if(!q && d.ok) window.__pkgCache={t:Date.now(), data:d};
  return d;
}
async function printChangelog(out){
  try{ const r=await fetch('/api/os/feed'); const d=await r.json();
    if(!d.ok) throw new Error('feed failed');
    const lines=['# /var/log/changelog.log — Ciago OS edge changelog (from /api/os/feed)',''];
    (d.commits||[]).forEach(c=>lines.push((c.date?c.date.slice(0,10):'??????????')+'  '+c.repo+'  '+c.msg));
    lines.push('');
    (d.health||[]).forEach(h=>lines.push('health: '+h.name+' '+(h.ok?'up':'down')+' '+(h.ms==null?'—':h.ms+'ms')));
    print(out, esc(lines.join('\n'))+'\n');
  }catch(e){ print(out, '<span class="err">changelog: feed unreachable</span>\n'); }
}

'''
js = js.replace(anchor, helpers + anchor, 1)
print('crypto + share + copilot helpers')

# ============ C. .desktop open ============
old = "  if(name==='Trash') return openFiles('/home/anuj/Desktop/Trash');"
new = ("  if(name==='Trash') return openFiles('/home/anuj/Desktop/Trash');\n"
       "  if(name.endsWith('.desktop')){ const content=DESK.files[path]||''; const m=content.match(/X-Ciago-Project=([A-Za-z0-9\\-_]+)/); if(m&&D.projects.some(p=>p.slug===m[1])) return openProject(m[1]); return openProjects(); }")
js = rep(js, old, new, '.desktop open')
print('.desktop open')

# ============ D. QS pills: What's New + Share Workspace ============
old = "    +pill('conky',icon('gauge'),'Desktop Widget',conkyOn()?'On':'Off',conkyOn())\n    +'</div>';"
new = ("    +pill('conky',icon('gauge'),'Desktop Widget',conkyOn()?'On':'Off',conkyOn())\n"
       "    +pill('whatsnew',icon('note'),'What\\'s New',whatsnewOn()?'On':'Off',whatsnewOn())\n"
       "    +pill('share',icon('code'),'Share Workspace','Copy link',false)\n"
       "    +'</div>';")
js = rep(js, old, new, 'QS pills')
old = "    else if(k==='conky'){ setConky(!conkyOn()); }"
new = ("    else if(k==='conky'){ setConky(!conkyOn()); }\n"
       "    else if(k==='whatsnew'){ setWhatsnew(!whatsnewOn()); }\n"
       "    else if(k==='share'){ hideCcPanel(); shareWorkspace(); }")
js = rep(js, old, new, 'QS pill handlers')
print('QS pills')

# ============ E. enterOS: copilot button + whatsnew + snapshot restore ============
old = "  buildMenus(); buildDock(); renderDesktopIcons(); updateTaskbar();"
new = ("  buildMenus(); buildDock(); renderDesktopIcons(); updateTaskbar();\n"
       "  const cp=$('#copilot-btn'); if(cp) cp.onclick=e=>{ e.stopPropagation(); hideCcPanel(); hideCalPopover(); toggleCopilot(); };\n"
       "  if(whatsnewOn()) renderWhatsNew();")
js = rep(js, old, new, 'enterOS copilot + whatsnew')
old = "  if(m==='hacker'){ openTerminal(); toast('Hacker Mode — terminal first. Try: ls -a ~'); }\n  else { openWindow('about','About — Anuj Kumar Tiwari', aboutHTML(), 680, 480); toast('Recruiter Mode — resume is one click away: open README.txt or Files → Anuj_Resume.pdf'); }"
new = ("  if(m==='hacker'){ openTerminal(); toast('Hacker Mode — terminal first. Try: ls -a ~'); }\n"
       "  else { openWindow('about','About — Anuj Kumar Tiwari', aboutHTML(), 680, 480); toast('Recruiter Mode — resume is one click away: open README.txt or Files → Anuj_Resume.pdf'); }\n"
       "  maybeRestoreSnapshot();")
js = rep(js, old, new, 'enterOS snapshot restore')
# hide copilot popover on outside click (same handler as the calendar popover)
old = "document.addEventListener('click', e=>{ const p=calPopoverEl(); if(p && p.style.display!=='none' && !p.contains(e.target) && !e.target.closest('#clock')) hideCalPopover(); });"
new = ("document.addEventListener('click', e=>{ const p=calPopoverEl(); if(p && p.style.display!=='none' && !p.contains(e.target) && !e.target.closest('#clock')) hideCalPopover(); const cp=document.getElementById('copilot-popover'); if(cp && cp.style.display==='block' && !cp.contains(e.target) && !e.target.closest('#copilot-btn')) cp.style.display='none'; });")
js = rep(js, old, new, 'copilot outside-click hide')
print('enterOS wiring')

# ============ F. COMMANDS + help ============
old = "'music','control'];"
new = "'music','control','dnf','ask','explain','secaudit','ssh-keygen','jwt','sha256sum','journalctl','dmesg','session'];"
js = rep(js, old, new, 'COMMANDS list')
old = "    case 'help': print(out,'Commands: help, whoami, neofetch, fastfetch, ls (-la), cd, pwd, cat &lt;file&gt;, tree, open &lt;id|name&gt;, projects, experience, skills, education, contact, resume, scheduler, git log --career, idor, sudo, sudo su, exit, nmap &lt;host&gt;, dig &lt;domain&gt;, curl ifconfig.me, curl -I &lt;url&gt;, systemctl status, sendmail &lt;to&gt; \\'&lt;subject&gt;\\' \\'&lt;msg&gt;\\', mail, who, wall \\'&lt;msg&gt;\\', touch/mkdir/rm (~/Desktop), matrix, hack, defend, clear, date, echo\\nApps: calc, notes, calendar, monitor, search &lt;text&gt;, music, control\\nFull guide: cat instruction.txt  (also in Files → instruction.txt)\\n'); break;"
new = ("    case 'help': print(out,'Commands: help, whoami, neofetch, fastfetch, ls (-la), cd, pwd, cat &lt;file&gt;, tree, open &lt;id|name&gt;, projects, experience, skills, education, contact, resume, scheduler, git log --career, idor, sudo, sudo su, exit, nmap &lt;host&gt;, dig &lt;domain&gt;, curl ifconfig.me, curl -I &lt;url&gt;, systemctl status, sendmail &lt;to&gt; \\'&lt;subject&gt;\\' \\'&lt;msg&gt;\\', mail, who, wall \\'&lt;msg&gt;\\', touch/mkdir/rm (~/Desktop), matrix, hack, defend, clear, date, echo\\n"
       "Edge: dnf list|search|info|install &lt;repo&gt;, ask \\'&lt;question&gt;\\', explain \\'&lt;command&gt;\\', secaudit &lt;domain&gt;, ssh-keygen -t ed25519|ecdsa, jwt decode &lt;token&gt;, sha256sum &lt;file|string&gt;, journalctl [-n N] [-r], dmesg, session share\\n"
       "Apps: calc, notes, calendar, monitor, search &lt;text&gt;, music, control\\nFull guide: cat instruction.txt  (also in Files → instruction.txt)\\n'); break;")
js = rep(js, old, new, 'help text')
print('COMMANDS + help')

# ============ G. cat: changelog + nested paths ============
old = "    case 'cat': { if(!arg){ print(out,'usage: cat &lt;file&gt; — try: cat about.txt\\n'); break; } if(arg==='/var/log/guestbook.log'){ printGuestbook(out); break; } let f=arg, listPath=cwd;"
new = ("    case 'cat': { if(!arg){ print(out,'usage: cat &lt;file&gt; — try: cat about.txt\\n'); break; } if(arg==='/var/log/guestbook.log'){ printGuestbook(out); break; } if(arg==='/var/log/changelog.log'){ printChangelog(out); break; } let f=arg, listPath=cwd;"
       "\n      if(f.startsWith('~/')&&f.slice(2).includes('/')){ const parts=f.slice(2).split('/'); const nm=parts.pop(); const dir='/home/anuj/'+parts.join('/'); if(fileList(dir).includes(nm)){ print(out, esc(fileContent(nm,dir))+'\\n'); break; } }"
       "\n      if(f.startsWith('/home/anuj/')&&f.slice(11).includes('/')){ const parts=f.slice(11).split('/'); const nm=parts.pop(); const dir='/home/anuj/'+parts.join('/'); if(fileList(dir).includes(nm)){ print(out, esc(fileContent(nm,dir))+'\\n'); break; } }")
js = rep(js, old, new, 'cat changelog + nested paths')
print('cat changelog')

# ============ H. new terminal cases (before case 'git':) ============
anchor = "    case 'git':"
assert anchor in js, 'git case anchor not found'
cases = r'''    case 'dnf': {
      const sub=(args[0]||'list').toLowerCase();
      try{
        if(sub==='list'||sub==='search'){
          const d=await pkgFetch(sub==='search'?(args[1]||''):'');
          if(!d.ok){ print(out,'<span class="err">dnf: '+(d.error||'package index unreachable')+'</span>\n'); break; }
          if(!d.repos.length){ print(out,'No matching packages.\n'); break; }
          const lines=['Available Packages'+(d.source==='fallback'?' (offline index — GitHub unreachable)':'')];
          d.repos.forEach(r=>{ const ver=r.updated?r.updated.slice(0,10).replace(/-/g,'.'): '1.0.0';
            lines.push((r.name+'.noarch').padEnd(30)+' '+ver.padEnd(12)+' ciago-os');
            if(r.desc) lines.push('    '+r.desc); });
          print(out, esc(lines.join('\n'))+'\n'); break;
        }
        if(sub==='info'){
          const name=args[1]; if(!name){ print(out,'usage: dnf info <repo>\n'); break; }
          const d=await pkgFetch(''); const r=(d.repos||[]).find(x=>x.name.toLowerCase()===name.toLowerCase());
          if(!r){ print(out,'<span class="err">dnf: no package named '+esc(name)+'</span>\n'); break; }
          print(out, esc(['Name        : '+r.name,'Version     : '+(r.updated?r.updated.slice(0,10).replace(/-/g,'.'):'1.0.0'),'Repository  : ciago-os','Owner       : '+r.owner,'Language    : '+r.lang,'Stars       : '+r.stars,'Updated     : '+(r.updated||'—'),'URL         : '+r.url,'Description : '+(r.desc||'—')].join('\n'))+'\n'); break;
        }
        if(sub==='install'){
          const name=args[1]; if(!name){ print(out,'usage: dnf install <repo>\n'); break; }
          const d=await pkgFetch(''); const r=(d.repos||[]).find(x=>x.name.toLowerCase()===name.toLowerCase());
          if(!r){ print(out,'<span class="err">dnf: no package named '+esc(name)+' — try: dnf search '+esc(name)+'</span>\n'); break; }
          print(out, 'Resolving dependencies… OK\n');
          await new Promise(rs=>setTimeout(rs,150));
          print(out, '[1/1] Installing '+r.name+'-1.0.0.noarch …\n');
          await new Promise(rs=>setTimeout(rs,250));
          const slug=r.name.toLowerCase();
          const desk='[Desktop Entry]\nType=Application\nName='+r.name+'\nExec=ciago-open '+slug+'\nIcon=org.gnome.Builder\nComment='+String(r.desc||'').replace(/\n/g,' ')+'\nX-Ciago-Repo='+r.owner+'/'+r.name+'\nX-Ciago-Project='+slug+'\n';
          deskWrite('/home/anuj/Desktop/'+r.name+'.desktop', desk);
          fetch('/api/os/journal',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({event:'dnf install',detail:r.owner+'/'+r.name})}).catch(()=>{});
          print(out, 'Installed: '+r.name+' — shortcut added to ~/Desktop ('+r.name+'.desktop)\nDouble-click it to open the project preview.\n');
          notify({title:'Package installed', body:r.name+' — shortcut on the Desktop.', icon:'folder', category:'files'});
          break;
        }
        print(out,'usage: dnf list | dnf search <keyword> | dnf info <repo> | dnf install <repo>\n');
      }catch(e){ print(out,'<span class="err">dnf: '+(e.message||'failed')+'</span>\n'); }
      break; }
    case 'ask': {
      const q=splitQuoted(raw.slice(4)).join(' ').trim();
      if(!q){ print(out,'usage: ask "<question>"\n'); break; }
      print(out, 'Copilot is thinking…\n');
      try{ const r=await fetch('/api/os/ai',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:q,mode:'ask'})}); const d=await r.json();
        print(out, d.ok?esc(d.answer).replace(/\n/g,'<br>')+'\n':'<span class="err">ask: '+(d.error||'failed')+'</span>\n');
      }catch(e){ print(out,'<span class="err">ask: copilot unreachable</span>\n'); }
      break; }
    case 'explain': {
      const q=splitQuoted(raw.slice(8)).join(' ').trim();
      if(!q){ print(out,'usage: explain "<command>"\n'); break; }
      try{ const r=await fetch('/api/os/ai',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:q,mode:'explain'})}); const d=await r.json();
        print(out, d.ok?esc(d.answer).replace(/\n/g,'<br>')+'\n':'<span class="err">explain: '+(d.error||'failed')+'</span>\n');
      }catch(e){ print(out,'<span class="err">explain: copilot unreachable</span>\n'); }
      break; }
    case 'secaudit': {
      const target=args[0]; if(!target){ print(out,'usage: secaudit <domain>\n'); break; }
      print(out, 'Auditing '+esc(target)+'…\n');
      try{ const r=await fetch('/api/os/sec',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({target})}); const d=await r.json();
        if(!d.ok){ print(out,'<span class="err">secaudit: '+esc(d.error||'failed')+'</span>\n'); break; }
        const col=s=>s==='pass'?'#4ade80':(s==='warn'?'#facc15':'#f87171');
        let html='Security audit: <b>'+esc(d.target)+'</b> — HTTP '+d.status+', '+d.ms+'ms'+(d.server?' · Server: '+esc(d.server):'')+'\nGrade: <b>'+d.grade+'</b> ('+d.score+'/100)\n';
        d.checks.forEach(c=>{ html+='<span style="color:'+col(c.status)+'">['+c.status.toUpperCase()+']</span> '+esc(c.label)+' ('+c.weight+' pts)'+(c.value?': '+esc(c.value):'')+(c.hint?' — '+esc(c.hint):'')+'\n'; });
        print(out, html); notify({title:'Security audit', body:d.target+' — grade '+d.grade+' ('+d.score+'/100)', icon:'lock', category:'system'});
      }catch(e){ print(out,'<span class="err">secaudit: audit service unreachable</span>\n'); }
      break; }
    case 'ssh-keygen': {
      let type='ed25519';
      const ti=args.indexOf('-t'); if(ti>=0&&args[ti+1]) type=args[ti+1].toLowerCase();
      if(type!=='ed25519'&&type!=='ecdsa'){ print(out,'usage: ssh-keygen -t ed25519|ecdsa\n'); break; }
      print(out, 'Generating public/private '+type+' key pair.\n');
      try{ const k=await genSshKey(type); SSH_KEYS=k; saveSsh();
        print(out, esc('Your identification has been saved in /home/anuj/.ssh/id_'+k.type+'\nYour public key has been saved in /home/anuj/.ssh/id_'+k.type+'.pub\nThe key fingerprint is:\n'+k.fp+' anuj@ciago\nThe key\'s randomart image is:\n'+k.art+'\n')+'\n');
        notify({title:'SSH key generated', body:k.type+' key saved to ~/.ssh/ — '+k.fp, icon:'lock', category:'system'});
      }catch(e){ print(out,'<span class="err">ssh-keygen: Web Crypto failed ('+(e.message||'unknown')+')</span>\n'); }
      break; }
    case 'jwt': {
      if(args[0]!=='decode'||!args[1]){ print(out,'usage: jwt decode <token>  (decode only — signatures are not verified)\n'); break; }
      const d=jwtDecode(args[1]);
      if(!d){ print(out,'<span class="err">jwt: not a valid JWT (need header.payload.signature)</span>\n'); break; }
      let html='Header:\n'+esc(JSON.stringify(d.h,null,2))+'\n\nPayload:\n'+esc(JSON.stringify(d.p,null,2))+'\n';
      if(d.p.exp){ const expMs=d.p.exp*1000; const left=expMs-Date.now(); html+='\n'+(left<0?'<span style="color:#f87171">EXPIRED</span> '+esc(new Date(expMs).toLocaleString('en-IN')):'Valid until '+esc(new Date(expMs).toLocaleString('en-IN'))+' ('+Math.floor(left/3600000)+'h left)'); }
      if(d.p.iat) html+='\nIssued: '+esc(new Date(d.p.iat*1000).toLocaleString('en-IN'));
      html+='\nSignature: '+esc(d.sig.slice(0,24))+'… (not verified — decode only)';
      print(out, html+'\n'); break; }
    case 'sha256sum': {
      if(!arg){ print(out,'usage: sha256sum <file|string>\n'); break; }
      const p=resolveTermPath(arg);
      const par=deskParent(p)===''?'/':deskParent(p);
      const nm=deskName(p);
      let content=null, label=arg;
      if(p.indexOf('/home/anuj/Desktop')===0&&fileList(par).includes(nm)) content=fileContent(nm,par);
      else if(fileList(cwd).includes(arg)) content=fileContent(arg,cwd);
      else if(fileList('/home/anuj').includes(arg)) content=fileContent(arg,'/home/anuj');
      else { content=arg; label='"'+arg+'" (string)'; }
      sha256Hex(content).then(h=>print(out, h+'  '+label+'\n'));
      break; }
    case 'journalctl': {
      let n=20, rev=false;
      for(let i=0;i<args.length;i++){ if(args[i]==='-n'&&args[i+1]) n=Math.max(1,parseInt(args[i+1],10)||20); if(args[i]==='-r') rev=true; }
      try{ const r=await fetch('/api/os/journal'); const d=await r.json();
        if(!d.ok){ print(out,'<span class="err">journalctl: '+(d.error||'failed')+'</span>\n'); break; }
        let es=d.entries.slice(); if(!rev) es=es.reverse();
        es=es.slice(0,n);
        const lines=es.map(e=>{ const t=new Date(e.t); const ts=t.toLocaleDateString('en-IN',{day:'2-digit',month:'short'})+' '+t.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}); return ts+'  '+(e.colo||'---')+'  '+e.event+'  '+e.detail; });
        print(out, esc(lines.join('\n')||'(journal empty)')+'\n');
      }catch(e){ print(out,'<span class="err">journalctl: journal unreachable</span>\n'); }
      break; }
    case 'dmesg': {
      const lines=(typeof bootLines!=='undefined'?bootLines:[]).map((l,i)=>'[ '+String((i*0.123).toFixed(6)).padStart(10,' ')+'] '+l);
      print(out, esc(lines.join('\n'))+'\n'); break; }
    case 'session': {
      if(args[0]==='share'){ await shareWorkspace(out); break; }
      print(out,'usage: session share — save this desktop layout and get a shareable link\n'); break; }
'''
js = js.replace(anchor, cases + anchor, 1)
print('terminal cases added')

open('js/app.js', 'w').write(js)
print('E3 DONE')
