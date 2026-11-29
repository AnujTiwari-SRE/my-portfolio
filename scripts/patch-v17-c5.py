#!/usr/bin/env python3
"""v17 C5: live System Monitor, Contact -> /api/os/mail, terminal edge commands
(fastfetch/neofetch, curl ifconfig.me, dig, curl -I, nmap, systemctl, sendmail,
mail, who, wall, guestbook echo/cat, Desktop touch/mkdir/rm), fileContent for
Desktop paths, tree includes Desktop."""
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
JS = ROOT / 'js/app.js'
js = JS.read_text()
Q = chr(39)

# ---- 1. helpers before runCmd (async net/mail/who/wall/fetch printers) ----
anchor = "function runCmd(out, raw){"
assert anchor in js
helpers = r'''
function splitQuoted(s){ const out=[]; let cur='', q=null; for(const ch of (s||'')){ if(q){ if(ch===q){ q=null; } else cur+=ch; } else if(ch==='"'||ch==="'"){ q=ch; } else if(/\s/.test(ch)){ if(cur){ out.push(cur); cur=''; } } else cur+=ch; } if(cur) out.push(cur); return out; }
function resolveTermPath(a){ let p=String(a||'').replace(/^~\//,'/home/anuj/').replace(/^~$/,'/home/anuj'); if(!p.startsWith('/')) p=(cwd==='/'?'/':cwd+'/')+p; return p.replace(/\/+/g,'/').replace(/\/$/,'')||'/'; }
async function apiNet(out, tool, target){
  try{ const r=await fetch('/api/os/net',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:tool,target:target})});
    const d=await r.json();
    if(!r.ok){ print(out,'<span class="err">'+esc(d.error||('request failed ('+r.status+')'))+'</span>\n'); return; }
    print(out, esc(d.output||JSON.stringify(d))+'\n');
  }catch(e){ print(out,'<span class="err">network error: '+esc(e.message)+'</span>\n'); }
}
async function printFetch(out){
  const emb=['   ██████╗██╗ █████╗  ██████╗  ██████╗','  ██╔════╝██║██╔══██╗██╔════╝ ██╔═══██╗','  ██║     ██║███████║██║  ███╗██║   ██║','  ██║     ██║██╔══██║██║   ██║██║   ██║','  ╚██████╗██║██║  ██║╚██████╔╝╚██████╔╝','   ╚═════╝╚═╝╚═╝  ╚═╝ ╚═════╝  ╚═════╝'];
  const pal=['#2ecc71','#2777ff','#f4f4f5','#ffb000','#ef4444','#62a0ea','#4ade80','#e04a3a'].map(c=>'<span style="display:inline-block;width:14px;height:14px;background:'+c+';margin-right:2px"></span>').join('');
  print(out,'<span style="color:#2ecc71">'+emb.join('\n')+'</span>\n');
  const sys=await fetchSysinfo();
  const gh=sys&&sys.github;
  const rows=[['anuj@ciago',''],['OS:','Ciago OS 1.0 (Fedora + Kali Hybrid)'],['Host:','Your browser — just became a node'],['Kernel:','Ciago Hybrid Scheduler'],['Shell:','zsh 5.9'],['Uptime:','visit #'+visits],['Stack:','Rust, Go, TypeScript, Linux'],['Memory:','PostgreSQL · MongoDB · Redis'],['Edge colo:',sys&&sys.colo?sys.colo+' ('+(sys.country||'?')+')':'— (offline)'],['ASN:',sys&&sys.asn?('AS'+sys.asn):'—'],['TLS:',sys&&sys.tls?sys.tls:'—'],['Protocol:',sys&&sys.protocol?sys.protocol:'—'],['GitHub:',gh&&gh.public_repos!=null?(gh.public_repos+' repos · '+gh.stars+' stars · '+gh.followers+' followers'):'—']];
  const spec=rows.map(([k,v])=>'<span style="color:var(--green2);font-weight:700">'+k+'</span> '+esc(v)).join('\n');
  print(out, spec+'\n'+pal+'\n');
}
async function printGuestbook(out){
  try{ const r=await fetch('/api/os/guestbook'); const d=await r.json();
    if(!d.entries||!d.entries.length){ print(out,'(guestbook is empty — be the first: echo "hello" >> /var/log/guestbook.log)\n'); return; }
    print(out, d.entries.map(e=>new Date(e.t).toISOString().slice(0,10)+'  '+e.name+': '+e.msg).join('\n')+'\n');
  }catch(e){ print(out,'<span class="err">cat: cannot read /var/log/guestbook.log</span>\n'); }
}
async function sendMailCmd(out, rawArgs){
  const parts=splitQuoted(rawArgs||'');
  if(parts.length<3){ print(out,'usage: sendmail <to> "<subject>" "<message>"\nExample: sendmail atpay2901@gmail.com "Hiring Anuj" "We would like to talk."\n'); return; }
  const to=parts[0], subject=parts[1], body=parts.slice(2).join(' ');
  try{ const r=await fetch('/api/os/mail',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({to:to,subject:subject,body:body,from:'anuj@ciago.local'})});
    const d=await r.json();
    if(!r.ok){ print(out,'<span class="err">'+esc(d.error||'mail failed')+'</span>\n'); return; }
    print(out,'<span class="ok">'+esc(d.message)+'</span>\n');
    notify({title:'Mail queued', body:'To '+to+' — '+subject, icon:'mail', category:'mail'});
  }catch(e){ print(out,'<span class="err">mail error: '+esc(e.message)+'</span>\n'); }
}
async function whoCmd(out){
  try{ const r=await fetch('/api/os/presence'); const d=await r.json();
    if(!d.sessions||!d.sessions.length){ print(out,'no one is online.\n'); return; }
    print(out,'NAME      TTY      IDLE   EDGE\n'+d.sessions.map(s=>(s.name||'guest').padEnd(10)+' '+s.pts.padEnd(9)+' '+s.idle.padEnd(7)+' '+(s.colo||'—')).join('\n')+'\n'+d.online+' user(s) online.\n');
  }catch(e){ print(out,'<span class="err">who: '+esc(e.message)+'</span>\n'); }
}
async function wallCmd(out, rawArgs){
  const m=(rawArgs||'').replace(/^["']|["']$/g,'').trim();
  if(!m){ print(out,'usage: wall "your message"\n'); return; }
  try{ const r=await fetch('/api/os/wall',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:SESSION_ID,message:m})});
    const d=await r.json();
    if(!r.ok){ print(out,'<span class="err">'+esc(d.error||'wall failed')+'</span>\n'); return; }
    print(out,'Broadcast message sent to all users.\n');
    notify({title:'wall — broadcast', body:m, icon:'bell', category:'wall'});
  }catch(e){ print(out,'<span class="err">wall error: '+esc(e.message)+'</span>\n'); }
}
'''
js = js.replace(anchor, helpers + anchor, 1)
print('helpers inserted')

# ---- 2. COMMANDS list ----
old_cmds = "const COMMANDS=['help','whoami','neofetch','fastfetch','ls','cd','pwd','cat','tree','open','projects','experience','skills','education','contact','resume','clear','date','echo','sudo','exit','nmap','matrix','hack','defend','scheduler','git','idor','ls -a','ls -la','calc','notes','calendar','monitor','search','music','control'];"
assert old_cmds in js
js = js.replace(old_cmds, "const COMMANDS=['help','whoami','neofetch','fastfetch','ls','cd','pwd','cat','tree','open','projects','experience','skills','education','contact','resume','clear','date','echo','sudo','exit','nmap','dig','nslookup','curl','systemctl','sendmail','mail','who','wall','touch','mkdir','rm','matrix','hack','defend','scheduler','git','idor','ls -a','ls -la','calc','notes','calendar','monitor','search','music','control'];", 1)
print('COMMANDS extended')

# ---- 3. help text ----
old_help = "case 'help': print(out,'Commands: help, whoami, neofetch, fastfetch, ls (-la), cd, pwd, cat &lt;file&gt;, tree, open &lt;id|name&gt;, projects, experience, skills, education, contact, resume, scheduler, git log --career, idor, sudo, sudo su, exit, nmap &lt;host&gt;, matrix, hack, defend, clear, date, echo\\nApps: calc, notes, calendar, monitor, search &lt;text&gt;, music, control\\nFull guide: cat instruction.txt  (also in Files → instruction.txt)\\n'); break;"
assert old_help in js
js = js.replace(old_help, "case 'help': print(out,'Commands: help, whoami, neofetch, fastfetch, ls (-la), cd, pwd, cat &lt;file&gt;, tree, open &lt;id|name&gt;, projects, experience, skills, education, contact, resume, scheduler, git log --career, idor, sudo, sudo su, exit, nmap &lt;host&gt;, dig &lt;domain&gt;, curl ifconfig.me, curl -I &lt;url&gt;, systemctl status, sendmail &lt;to&gt; \\'&lt;subject&gt;\\' \\'&lt;msg&gt;\\', mail, who, wall \\'&lt;msg&gt;\\', touch/mkdir/rm (~/Desktop), matrix, hack, defend, clear, date, echo\\nApps: calc, notes, calendar, monitor, search &lt;text&gt;, music, control\\nFull guide: cat instruction.txt  (also in Files → instruction.txt)\\n'); break;", 1)
print('help updated')

# ---- 4. neofetch -> live ----
m = re.search(r"    case 'neofetch': case 'fastfetch': \{.*?break; \}\n", js, re.S)
assert m, 'neofetch block not found'
js = js[:m.start()] + "    case 'neofetch': case 'fastfetch': printFetch(out); break;\n" + js[m.end():]
print('neofetch live')

# ---- 5. cd: Desktop support ----
old_cd = """      else if(dest==='/home/anuj/skills'||arg==='skills'){ cwd='/home/anuj/skills'; }"""
assert old_cd in js
js = js.replace(old_cd, old_cd + """
      else if(dest==='/home/anuj/Desktop'||arg==='Desktop'){ cwd='/home/anuj/Desktop'; }
      else if(dest.indexOf('/home/anuj/Desktop/')===0 && DESK.dirs[dest]){ cwd=dest; }""", 1)
print('cd Desktop')

# ---- 6. cat: guestbook special case ----
old_cat = "    case 'cat': { if(!arg){ print(out,'usage: cat &lt;file&gt; — try: cat about.txt\\n'); break; } let f=arg, listPath=cwd;"
assert old_cat in js
js = js.replace(old_cat, "    case 'cat': { if(!arg){ print(out,'usage: cat &lt;file&gt; — try: cat about.txt\\n'); break; } if(arg==='/var/log/guestbook.log'){ printGuestbook(out); break; } let f=arg, listPath=cwd;", 1)
print('cat guestbook')

# ---- 7. tree: include Desktop ----
m = re.search(r"    case 'tree': print\(out,'/home/anuj\\n.*?skills/\\n.*?tools\.txt\\n'\); break;\n", js, re.S)
assert m, 'tree block not found'
js = js[:m.start()] + r"""    case 'tree': { const desk=deskList('/home/anuj/Desktop'); const deskTree=desk.length?'\n├── Desktop/\n'+desk.map((n,i)=>'│   '+(i===desk.length-1?'└── ':'├── ')+n+(DESK.dirs['/home/anuj/Desktop/'+n]?'/':'')).join('\n'):''; print(out,'/home/anuj\n├── about.txt\n├── instruction.txt\n├── experience.log\n├── skills.json\n├── stats.txt\n├── education.txt\n├── contact.txt\n├── resume.md\n├── Anuj_Resume.pdf\n├── .flag.txt\n├── projects/\n│   '+D.projects.map(x=>'├── '+x.slug+'.md').join('\n│   ')+'\n├── experience/\n│   ├── jio.log\n│   ├── microtex.log\n│   └── synapsesphere.log\n├── skills/\n│   ├── languages.txt\n│   └── tools.txt'+deskTree+'\n'); break; }
""" + js[m.end():]
print('tree Desktop')

# ---- 8. echo: >> /var/log/guestbook.log redirect ----
old_echo = "    case 'echo': print(out, esc(arg)+'\\n'); break;"
assert old_echo in js
js = js.replace(old_echo, r"""    case 'echo': { const redir=raw.match(/^(.*?)\s*>>\s*(\S+)\s*$/);
      if(redir && redir[2]==='/var/log/guestbook.log'){ const msg=redir[1].replace(/^echo\s+/,'').replace(/^["']|["']$/g,'').trim();
        if(msg){ fetch('/api/os/guestbook',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'anuj',message:msg})}).then(r=>r.json()).then(d=>{ if(d.ok) notify({title:'Guestbook signed', body:'anuj: '+msg, icon:'note', category:'guestbook'}); }).catch(()=>{}); }
        print(out,'');
      } else print(out, esc(arg)+'\n');
      break; }""", 1)
print('echo >> guestbook')

# ---- 9. nmap -> live (worker) ----
m = re.search(r"    case 'nmap': \{.*?break; \}\n", js, re.S)
assert m, 'nmap block not found'
js = js[:m.start()] + "    case 'nmap': { const host=arg||'localhost'; apiNet(out,'nmap',host); break; }\n" + js[m.end():]
print('nmap live')

# ---- 10. new command cases (insert before the 'git' case) ----
anchor_git = "    case 'git':"
assert anchor_git in js
new_cases = r'''    case 'curl': {
      if(arg==='ifconfig.me'||arg==='ifconfig.me/ip'||arg==='https://ifconfig.me'||arg==='https://ifconfig.me/ip'){ fetch('/api/os/ip').then(r=>r.json()).then(d=>{ if(d.ip) print(out, d.ip+'\n'); else print(out,'<span class="err">curl: could not reach ifconfig.me</span>\n'); }).catch(e=>print(out,'<span class="err">curl: '+esc(e.message)+'</span>\n')); break; }
      if(arg.indexOf('-I ')===0||arg.indexOf('--head ')===0){ const u=arg.replace(/^(-I|--head)\s+/,'').trim(); if(!u){ print(out,'usage: curl -I <url>\n'); break; } apiNet(out,'curl',u); break; }
      print(out,'usage: curl ifconfig.me | curl -I <url>\n'); break; }
    case 'dig': case 'nslookup': { if(!arg){ print(out,'usage: dig <domain> — try: dig example.com\n'); break; } apiNet(out,'dig',arg); break; }
    case 'systemctl': { if(arg.indexOf('status')===0){ fetchSysinfo().then(s=>{ const lines=['● ciago-os.service — Ciago OS Edge Desktop','   Loaded: loaded (/etc/systemd/system/ciago-os.service; enabled)','   Active: active (running)','   Edge: '+(s.colo||'—')+' · '+(s.country||'—')+' · TLS '+(s.tls||'—')]; (s.health||[]).forEach(h=>lines.push('   '+(h.status==='up'?'●':'○')+' '+h.name+': '+h.status+(h.status==='up'?' ('+h.ms+' ms)':''))); print(out, lines.join('\n')+'\n'); }); break; } print(out,'usage: systemctl status\n'); break; }
    case 'sendmail': { sendMailCmd(out, arg); break; }
    case 'mail': { openContact(); print(out,'Opened Contact — fill in the form to send mail (queued on the edge).\n'); break; }
    case 'who': { whoCmd(out); break; }
    case 'wall': { wallCmd(out, arg); break; }
    case 'touch': { if(!arg){ print(out,'usage: touch <file> — try: touch ~/Desktop/note.txt\n'); break; } const p=resolveTermPath(arg); if(p.indexOf('/home/anuj/Desktop')===0){ deskWrite(p, DESK.files[p]||''); print(out,''); } else print(out,'<span class="err">touch: '+esc(arg)+' — only ~/Desktop is writable in this demo FS</span>\n'); break; }
    case 'mkdir': { if(!arg){ print(out,'usage: mkdir <dir>\n'); break; } const p=resolveTermPath(arg); if(p.indexOf('/home/anuj/Desktop')===0){ if(deskMkdir(p)) print(out,''); else print(out,'<span class="err">mkdir: '+esc(arg)+' — already exists</span>\n'); } else print(out,'<span class="err">mkdir: '+esc(arg)+' — only ~/Desktop is writable in this demo FS</span>\n'); break; }
    case 'rm': { if(!arg){ print(out,'usage: rm <file>  (rm -r <dir>)\n'); break; } const target=arg.replace(/^-r\s+/,'').replace(/^--recursive\s+/,''); const p=resolveTermPath(target); if(p.indexOf('/home/anuj/Desktop')===0 && (DESK.files[p]!=null||DESK.dirs[p])){ deskRm(p); print(out,''); } else print(out,'<span class="err">rm: '+esc(target)+' — not found on the Desktop</span>\n'); break; }
'''
js = js.replace(anchor_git, new_cases + anchor_git, 1)
print('new terminal cases added')

# ---- 11. fileContent: Desktop paths ----
old_fc = "function fileContent(name, path){\n  const p=D.profile;"
assert old_fc in js
js = js.replace(old_fc, """function fileContent(name, path){
  if(path.indexOf('/home/anuj/Desktop')===0){
    const full=path+'/'+name;
    if(DESK.files[full]!=null) return DESK.files[full];
    if(DESK.dirs[full]) return '(directory — open it in Files)';
    if(name==='guestbook.log') return 'Live guestbook — open it to see real entries, or run: cat /var/log/guestbook.log';
    return '(empty file)';
  }
  const p=D.profile;""", 1)
print('fileContent Desktop')

# ---- 12. Files app: guestbook.log opens the guestbook window ----
old_fclick = "    if(f==='Anuj_Resume.pdf'){ view.innerHTML='<h3>Anuj_Resume.pdf</h3><p>Resume (PDF, in public/Anuj_Resume.pdf).</p><a class=\"btn\" href=\"public/Anuj_Resume.pdf\" target=\"_blank\" rel=\"noopener\">View / Download PDF</a>'; return; }"
assert old_fclick in js
js = js.replace(old_fclick, old_fclick + """
    if(f==='guestbook.log'){ openGuestbook(); return; }""", 1)
print('Files guestbook click')

# ---- 13. Contact GUI -> /api/os/mail (keep mailto as fallback) ----
old_ct = """  win.querySelector('#ct-send').onclick=()=>{ const n=win.querySelector('#ct-name').value||'Hiring manager'; const m=win.querySelector('#ct-msg').value||'I would like to discuss hiring Anuj.'; location.href='mailto:'+p.email+'?subject='+encodeURIComponent('Ticket #1337 — Hiring Anuj — '+n)+'&body='+encodeURIComponent(m); }; }"""
assert old_ct in js
js = js.replace(old_ct, """  win.querySelector('#ct-send').onclick=async()=>{ const n=win.querySelector('#ct-name').value||'Hiring manager'; const m=win.querySelector('#ct-msg').value||'I would like to discuss hiring Anuj.'; const btn=win.querySelector('#ct-send'); btn.textContent='Sending…'; btn.disabled=true;
    try{ const r=await fetch('/api/os/mail',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({to:p.email,subject:'Ticket #1337 — Hiring Anuj — '+n,body:m,from:'guest@ciago.local'})});
      const d=await r.json();
      if(!r.ok) throw new Error(d.error||'mail failed');
      btn.textContent='Ticket sent ✓'; notify({title:'Mail queued', body:'Ticket #1337 — '+d.message, icon:'mail', category:'mail'});
      const note=document.createElement('p'); note.innerHTML='<span class="ok">'+esc(d.message)+'</span> — queued on the edge mail daemon. Prefer your own mail app? <a href="mailto:'+esc(p.email)+'?subject='+encodeURIComponent('Ticket #1337 — Hiring Anuj — '+n)+'&body='+encodeURIComponent(m)+'">Open mail app instead</a>'; win.querySelector('.win-body').appendChild(note);
    }catch(e){ btn.textContent='Send ticket'; btn.disabled=false; toast('Mail failed: '+e.message+' — try the mail app link below.'); }
  }; }""", 1)
old_ctbtn = "<button class=\"btn\" id=\"ct-send\">Open ticket via email</button><p class=\"muted\">This opens your mail app with a pre-filled email to '+esc(p.email)+' — nothing is sent silently.</p>"
assert old_ctbtn in js
js = js.replace(old_ctbtn, "<button class=\"btn\" id=\"ct-send\">Send ticket</button><p class=\"muted\">Sends via the Ciago edge mail daemon (queued, Postfix-style receipt) — nothing is sent silently, and your message is never stored beyond the queue.</p>", 1)
print('Contact -> /api/os/mail')

# ---- 14. System Monitor: live edge card + service table ----
m = re.search(r"function openMonitor\(\)\{.*?^}\n", js, re.S | re.M)
assert m, 'openMonitor not found'
new_mon = r'''function openMonitor(){
  const win=openWindow('monitor','System Monitor','',620,500);
  const b=win.querySelector('.win-body');
  b.innerHTML='<h3>'+icon('chart')+' System Monitor</h3>'
    +'<p class="muted">Live edge telemetry from /api/os/sysinfo. CPU/RAM are simulated in your browser (labelled); the edge card and service table are real.</p>'
    +'<div id="mon-edge"><p class="muted">Loading edge telemetry…</p></div>'
    +'<h3>Services</h3><div id="mon-health" class="sys-health"><p class="muted">Checking…</p></div>'
    +'<p>CPU (simulated) <b id="mon-cpu-v"></b></p><div class="sys-bar"><i id="mon-cpu" style="width:0%"></i></div>'
    +'<p>Memory (JS heap / simulated) <b id="mon-ram-v"></b></p><div class="sys-bar"><i id="mon-ram" style="width:0%"></i></div>'
    +'<p>History (last 30s, CPU)</p><div class="spark" id="mon-spark"></div>'
    +'<h3>Processes — open windows</h3><div id="mon-procs"></div>';
  let cpu=32, hist=[];
  const renderEdge=async()=>{
    const s=await fetchSysinfo();
    const e=b.querySelector('#mon-edge'); if(!e) return;
    e.innerHTML='<p>Edge colo <b>'+esc(s.colo||'—')+'</b> · Country <b>'+esc(s.country||'—')+'</b> · ASN <b>'+(s.asn?'AS'+s.asn:'—')+'</b></p><p>TLS <b>'+esc(s.tls||'—')+'</b> · Protocol <b>'+esc(s.protocol||'—')+'</b> · GitHub <b>'+(s.github&&s.github.public_repos!=null?s.github.public_repos+' repos · '+s.github.stars+' stars':'—')+'</b></p>';
    const h=b.querySelector('#mon-health'); if(h) h.innerHTML=(s.health||[]).map(x=>'<span>'+esc(x.name)+'</span><span><span class="dot" style="background:'+(x.status==='up'?'#2ecc71':'#ef4444')+'"></span> '+x.status+'</span><span class="muted">'+(x.status==='up'?x.ms+' ms':'code '+x.code)+'</span>').join('')||'<p class="muted">No health data.</p>';
  };
  renderEdge();
  const tick=()=>{
    if(!document.contains(b)) return;
    cpu=Math.max(5,Math.min(92,cpu+(Math.random()-0.5)*18));
    let ram;
    if(performance.memory){ ram=Math.round(performance.memory.usedJSHeapSize/performance.memory.jsHeapSizeLimit*100); }
    else { ram=Math.max(20,Math.min(85,45+Math.round(Math.sin(Date.now()/9000)*15))); }
    b.querySelector('#mon-cpu').style.width=cpu+'%'; b.querySelector('#mon-cpu-v').textContent=Math.round(cpu)+'%';
    b.querySelector('#mon-ram').style.width=ram+'%'; b.querySelector('#mon-ram-v').textContent=ram+'%';
    hist.push(Math.round(cpu)); if(hist.length>30) hist.shift();
    b.querySelector('#mon-spark').innerHTML=hist.map(v=>'<i style="height:'+Math.max(4,v)+'%\" title="'+v+'%\"></i>').join('');
    b.querySelector('#mon-procs').innerHTML=Object.keys(windows).map(id=>'<p>▸ '+esc(windows[id].querySelector('.win-title span').textContent)+' <span class="muted">['+esc(id)+']</span></p>').join('')||'<p class="muted">No windows open.</p>';
  };
  tick(); const iv=setInterval(()=>{ if(!document.contains(b)){ clearInterval(iv); return; } tick(); },1000);
  const iv2=setInterval(()=>{ if(!document.contains(b)){ clearInterval(iv2); return; } renderEdge(); },10000);
}
'''
js = js[:m.start()] + new_mon + js[m.end():]
print('System Monitor live')

JS.write_text(js)
print('C5 DONE')
