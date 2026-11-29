#!/usr/bin/env python3
"""v19 E3b fix: runCmd is NOT async (existing async cases call helpers
fire-and-forget). Move the await-using case bodies into async helper
functions defined before runCmd; cases become one-liners.
"""
import re

js = open('js/app.js').read()

# ---- 1. add async helpers before apiNet ----
anchor = "async function apiNet(out, tool, target){"
assert anchor in js, 'apiNet anchor not found'
helpers = r'''async function dnfCmd(out, args){
  const sub=(args[0]||'list').toLowerCase();
  try{
    if(sub==='list'||sub==='search'){
      const d=await pkgFetch(sub==='search'?(args[1]||''):'');
      if(!d.ok){ print(out,'<span class="err">dnf: '+(d.error||'package index unreachable')+'</span>\n'); return; }
      if(!d.repos.length){ print(out,'No matching packages.\n'); return; }
      const lines=['Available Packages'+(d.source==='fallback'?' (offline index — GitHub unreachable)':'')];
      d.repos.forEach(r=>{ const ver=r.updated?r.updated.slice(0,10).replace(/-/g,'.'): '1.0.0';
        lines.push((r.name+'.noarch').padEnd(30)+' '+ver.padEnd(12)+' ciago-os');
        if(r.desc) lines.push('    '+r.desc); });
      print(out, esc(lines.join('\n'))+'\n'); return;
    }
    if(sub==='info'){
      const name=args[1]; if(!name){ print(out,'usage: dnf info <repo>\n'); return; }
      const d=await pkgFetch(''); const r=(d.repos||[]).find(x=>x.name.toLowerCase()===name.toLowerCase());
      if(!r){ print(out,'<span class="err">dnf: no package named '+esc(name)+'</span>\n'); return; }
      print(out, esc(['Name        : '+r.name,'Version     : '+(r.updated?r.updated.slice(0,10).replace(/-/g,'.'):'1.0.0'),'Repository  : ciago-os','Owner       : '+r.owner,'Language    : '+r.lang,'Stars       : '+r.stars,'Updated     : '+(r.updated||'—'),'URL         : '+r.url,'Description : '+(r.desc||'—')].join('\n'))+'\n'); return;
    }
    if(sub==='install'){
      const name=args[1]; if(!name){ print(out,'usage: dnf install <repo>\n'); return; }
      const d=await pkgFetch(''); const r=(d.repos||[]).find(x=>x.name.toLowerCase()===name.toLowerCase());
      if(!r){ print(out,'<span class="err">dnf: no package named '+esc(name)+' — try: dnf search '+esc(name)+'</span>\n'); return; }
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
      return;
    }
    print(out,'usage: dnf list | dnf search <keyword> | dnf info <repo> | dnf install <repo>\n');
  }catch(e){ print(out,'<span class="err">dnf: '+(e.message||'failed')+'</span>\n'); }
}
async function askCmd(out, raw, mode){
  const q=splitQuoted(raw.slice(mode==='ask'?4:8)).join(' ').trim();
  if(!q){ print(out, mode==='ask'?'usage: ask "<question>"\n':'usage: explain "<command>"\n'); return; }
  if(mode==='ask') print(out, 'Copilot is thinking…\n');
  try{ const r=await fetch('/api/os/ai',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:q,mode})}); const d=await r.json();
    print(out, d.ok?esc(d.answer).replace(/\n/g,'<br>')+'\n':'<span class="err">'+mode+': '+(d.error||'failed')+'</span>\n');
  }catch(e){ print(out,'<span class="err">'+mode+': copilot unreachable</span>\n'); }
}
async function secauditCmd(out, target){
  print(out, 'Auditing '+esc(target)+'…\n');
  try{ const r=await fetch('/api/os/sec',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({target})}); const d=await r.json();
    if(!d.ok){ print(out,'<span class="err">secaudit: '+esc(d.error||'failed')+'</span>\n'); return; }
    const col=s=>s==='pass'?'#4ade80':(s==='warn'?'#facc15':'#f87171');
    let html='Security audit: <b>'+esc(d.target)+'</b> — HTTP '+d.status+', '+d.ms+'ms'+(d.server?' · Server: '+esc(d.server):'')+'\nGrade: <b>'+d.grade+'</b> ('+d.score+'/100)\n';
    d.checks.forEach(c=>{ html+='<span style="color:'+col(c.status)+'">['+c.status.toUpperCase()+']</span> '+esc(c.label)+' ('+c.weight+' pts)'+(c.value?': '+esc(c.value):'')+(c.hint?' — '+esc(c.hint):'')+'\n'; });
    print(out, html); notify({title:'Security audit', body:d.target+' — grade '+d.grade+' ('+d.score+'/100)', icon:'lock', category:'system'});
  }catch(e){ print(out,'<span class="err">secaudit: audit service unreachable</span>\n'); }
}
async function sshkeygenCmd(out, type){
  print(out, 'Generating public/private '+type+' key pair.\n');
  try{ const k=await genSshKey(type); SSH_KEYS=k; saveSsh();
    print(out, esc('Your identification has been saved in /home/anuj/.ssh/id_'+k.type+'\nYour public key has been saved in /home/anuj/.ssh/id_'+k.type+'.pub\nThe key fingerprint is:\n'+k.fp+' anuj@ciago\nThe key\'s randomart image is:\n'+k.art+'\n')+'\n');
    notify({title:'SSH key generated', body:k.type+' key saved to ~/.ssh/ — '+k.fp, icon:'lock', category:'system'});
  }catch(e){ print(out,'<span class="err">ssh-keygen: Web Crypto failed ('+(e.message||'unknown')+')</span>\n'); }
}
async function journalctlCmd(out, args){
  let n=20, rev=false;
  for(let i=0;i<args.length;i++){ if(args[i]==='-n'&&args[i+1]) n=Math.max(1,parseInt(args[i+1],10)||20); if(args[i]==='-r') rev=true; }
  try{ const r=await fetch('/api/os/journal'); const d=await r.json();
    if(!d.ok){ print(out,'<span class="err">journalctl: '+(d.error||'failed')+'</span>\n'); return; }
    let es=d.entries.slice(); if(!rev) es=es.reverse();
    es=es.slice(0,n);
    const lines=es.map(e=>{ const t=new Date(e.t); const ts=t.toLocaleDateString('en-IN',{day:'2-digit',month:'short'})+' '+t.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}); return ts+'  '+(e.colo||'---')+'  '+e.event+'  '+e.detail; });
    print(out, esc(lines.join('\n')||'(journal empty)')+'\n');
  }catch(e){ print(out,'<span class="err">journalctl: journal unreachable</span>\n'); }
}

'''
js = js.replace(anchor, helpers + anchor, 1)

# ---- 2. replace the await-using case bodies with one-liners ----
m = re.search(r"    case 'dnf': \{.*?    case 'git':", js, re.S)
assert m, 'dnf..git block not found'
new_cases = r'''    case 'dnf': dnfCmd(out, args); break;
    case 'ask': askCmd(out, raw, 'ask'); break;
    case 'explain': askCmd(out, raw, 'explain'); break;
    case 'secaudit': { const target=args[0]; if(!target){ print(out,'usage: secaudit <domain>\n'); break; } secauditCmd(out, target); break; }
    case 'ssh-keygen': { let type='ed25519'; const ti=args.indexOf('-t'); if(ti>=0&&args[ti+1]) type=args[ti+1].toLowerCase(); if(type!=='ed25519'&&type!=='ecdsa'){ print(out,'usage: ssh-keygen -t ed25519|ecdsa\n'); break; } sshkeygenCmd(out, type); break; }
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
    case 'journalctl': journalctlCmd(out, args); break;
    case 'dmesg': {
      const lines=(typeof bootLines!=='undefined'?bootLines:[]).map((l,i)=>'[ '+String((i*0.123).toFixed(6)).padStart(10,' ')+'] '+l);
      print(out, esc(lines.join('\n'))+'\n'); break; }
    case 'session': {
      if(args[0]==='share'){ shareWorkspace(out); break; }
      print(out,'usage: session share — save this desktop layout and get a shareable link\n'); break; }
    case 'git':'''
js = js[:m.start()] + new_cases + js[m.end():]

open('js/app.js', 'w').write(js)
print('E3b DONE')
