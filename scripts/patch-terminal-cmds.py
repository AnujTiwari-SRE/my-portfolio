import pathlib

p = pathlib.Path('js/app.js'); s = p.read_text()

# ---------- help: new commands ----------
old = """    case 'help': print(out,'Commands: help, whoami, neofetch, ls, cd, pwd, cat &lt;file&gt;, open &lt;id|name&gt;, projects, experience, skills, education, contact, resume, scheduler, git log --career, idor, sudo, matrix, hack, defend, clear, date, echo\\nApps: calc, notes, calendar, monitor, search &lt;text&gt;, music, control\\nFull guide: cat instruction.txt  (also in Files → instruction.txt)\\n'); break;"""
new = """    case 'help': print(out,'Commands: help, whoami, neofetch, fastfetch, ls (-la), cd, pwd, cat &lt;file&gt;, tree, open &lt;id|name&gt;, projects, experience, skills, education, contact, resume, scheduler, git log --career, idor, sudo, sudo su, exit, nmap &lt;host&gt;, matrix, hack, defend, clear, date, echo\\nApps: calc, notes, calendar, monitor, search &lt;text&gt;, music, control\\nFull guide: cat instruction.txt  (also in Files → instruction.txt)\\n'); break;"""
assert old in s; s = s.replace(old, new)

# ---------- neofetch / fastfetch: split layout with ASCII emblem + specs + palette ----------
old = """    case 'neofetch': print(out,'<span class="ok">anuj@ciago</span>\\nOS: Ciago OS 1.0 (security edition)\\nHost: Your browser — just became a node\\nKernel: Ciago Hybrid Scheduler\\nShell: ciago-sh 1.0\\nUptime: visit #'+visits+'\\nCPU: Go / Rust / TypeScript\\nMemory: PostgreSQL · MongoDB · Redis\\n'); break;"""
new = """    case 'neofetch': case 'fastfetch': { const emb=['   ██████╗██╗ █████╗  ██████╗  ██████╗','  ██╔════╝██║██╔══██╗██╔════╝ ██╔═══██╗','  ██║     ██║███████║██║  ███╗██║   ██║','  ██║     ██║██╔══██║██║   ██║██║   ██║','  ╚██████╗██║██║  ██║╚██████╔╝╚██████╔╝','   ╚═════╝╚═╝╚═╝  ╚═╝ ╚═════╝  ╚═════╝']; const pal=['#2ecc71','#2777ff','#f4f4f5','#ffb000','#ef4444','#62a0ea','#4ade80','#e04a3a'].map(c=>'<span style="display:inline-block;width:14px;height:14px;background:'+c+';margin-right:2px"></span>').join(''); const rows=[['<span class="ok">anuj@ciago</span>',''],['OS:','Ciago OS 1.0 (Fedora + Kali Hybrid)'],['Host:','Your browser — just became a node'],['Kernel:','Ciago Hybrid Scheduler'],['Shell:','zsh 5.9'],['Uptime:','visit #'+visits],['Stack:','Rust, Go, TypeScript, Linux'],['Memory:','PostgreSQL · MongoDB · Redis']]; const spec=rows.map(([k,v])=>'<span style="color:var(--green2);font-weight:700">'+k+'</span> '+esc(v)).join('\\n'); print(out,'<span style="color:#2ecc71">'+emb.join('\\n')+'</span>\\n'+spec+'\\n'+pal+'\\n'); break; }"""
assert old in s; s = s.replace(old, new)

# ---------- ls -la ----------
old = """    case 'ls': { const showHidden = raw.includes('-a'); const list=fileList(cwd).filter(f=>showHidden||!f.startsWith('.')); print(out, list.join('  ')+'\\n'); if(showHidden&&cwd==='/home/anuj'&&!flags.flag){ print(out,'<span class="dim">Hint: .flag.txt is hidden here. Try: cat .flag.txt</span>\\n'); } break; }"""
new = """    case 'ls': { const showHidden = raw.includes('-a'); const long = raw.includes('-la')||raw.includes('-l'); const list=fileList(cwd).filter(f=>showHidden||!f.startsWith('.'));
      if(long){ const lines=list.map(f=>{ const isDir=!f.includes('.')||f==='projects'||f==='experience'||f==='skills'; const sz=isDir?'4096':String(fileContent(f,cwd).length); return (isDir?'drwxr-xr-x':'-rw-r--r--')+'  1 anuj anuj '+sz.padStart(6)+' Jan 12 09:30  '+f; }); print(out,'total '+list.length+'\\n'+lines.join('\\n')+'\\n'); }
      else print(out, list.join('  ')+'\\n');
      if(showHidden&&cwd==='/home/anuj'&&!flags.flag){ print(out,'<span class="dim">Hint: .flag.txt is hidden here. Try: cat .flag.txt</span>\\n'); } break; }"""
assert old in s; s = s.replace(old, new)

# ---------- cd: experience/skills/~/... + title update ----------
old = """    case 'cd': { if(!arg||arg==='~'||arg==='/home/anuj'){ cwd='/home/anuj'; } else if(arg==='projects'){ cwd='/home/anuj/projects'; } else if(arg==='..'){ cwd='/home/anuj'; } else { print(out,'<span class="err">cd: no such directory: '+esc(arg)+'</span>\\n'); break; } print(out,''); break; }"""
new = """    case 'cd': { const dest=(arg||'').replace(/^~\\//,'/home/anuj/').replace(/^~$/,'/home/anuj');
      if(!arg||dest==='/home/anuj'){ cwd='/home/anuj'; }
      else if(dest==='/home/anuj/projects'||arg==='projects'){ cwd='/home/anuj/projects'; }
      else if(dest==='/home/anuj/experience'||arg==='experience'){ cwd='/home/anuj/experience'; }
      else if(dest==='/home/anuj/skills'||arg==='skills'){ cwd='/home/anuj/skills'; }
      else if(arg==='..'){ cwd=cwd.split('/').slice(0,-1).join('/')||'/home/anuj'; if(!cwd.startsWith('/home/anuj')) cwd='/home/anuj'; }
      else { print(out,'<span class="err">cd: no such directory: '+esc(arg)+'</span>\\n'); break; }
      setTermTitle(); print(out,''); break; }"""
assert old in s; s = s.replace(old, new)

# ---------- tree ----------
old = """    case 'projects': print(out,'projects/\\n'+D.projects.map(x=>'['+x.id+'] '+x.name+'  '+x.tagline+'  '+x.stack.join(' · ')).join('\\n')+'\\nTo play one: type open 2 — then pick a symptom and click Run diagnosis. Or click Projects in the dock → Open interactive →\\n'); break;"""
new = """    case 'tree': print(out,'/home/anuj\\n├── about.txt\\n├── instruction.txt\\n├── experience.log\\n├── skills.json\\n├── stats.txt\\n├── education.txt\\n├── contact.txt\\n├── resume.md\\n├── Anuj_Resume.pdf\\n├── .flag.txt\\n├── projects/\\n│   '+D.projects.map(x=>'├── '+x.slug+'.md').join('\\n│   ')+'\\n├── experience/\\n│   ├── jio.log\\n│   ├── microtex.log\\n│   └── synapsesphere.log\\n└── skills/\\n    ├── languages.txt\\n    └── tools.txt\\n'); break;
    case 'projects': print(out,'projects/\\n'+D.projects.map(x=>'['+x.id+'] '+x.name+'  '+x.tagline+'  '+x.stack.join(' · ')).join('\\n')+'\\nTo play one: type open 2 — then pick a symptom and click Run diagnosis. Or click Projects in the dock → Open interactive →\\n'); break;"""
assert old in s; s = s.replace(old, new)

# ---------- open: files/contact/about ----------
old = """    case 'open': { const q=(arg||'').toLowerCase(); const pr=D.projects.find(x=>String(x.id)===q||x.slug===q||x.name.toLowerCase()===q); if(pr){ openProject(pr.slug); print(out,'Opened '+pr.name+' in a window.\\n'); } else if(q==='resume'||q==='about'){ openResume(); } else { print(out,'usage: open &lt;id|name&gt; — try: open 1\\n'); } break; }"""
new = """    case 'open': { const q=(arg||'').toLowerCase(); const pr=D.projects.find(x=>String(x.id)===q||x.slug===q||x.name.toLowerCase()===q); if(pr){ openProject(pr.slug); print(out,'Opened '+pr.name+' in a window.\\n'); } else if(q==='resume'){ openResume(); print(out,'Opened resume.\\n'); } else if(q==='about'){ route('about'); print(out,'Opened About.\\n'); } else if(q==='contact'){ openContact(); print(out,'Opened Contact.\\n'); } else if(q==='files'||q==='home'){ openFiles('/home/anuj'); print(out,'Opened Files.\\n'); } else { print(out,'usage: open &lt;id|name&gt; — try: open 1, open files, open about, open contact\\n'); } break; }"""
assert old in s; s = s.replace(old, new)

# ---------- sudo su / exit (root mode) + nmap ----------
old = """    case 'sudo': flags.root=true; saveFlags(); print(out,'<span class="ok">[sudo] root access granted. Challenge 3/3 complete.</span>\\n'); break;"""
new = """    case 'sudo': if(arg==='su'){ termRoot=true; flags.root=true; saveFlags(); setTermTitle(); print(out,'<span class="ok">root session — you are now root@ciago. Type exit to return to anuj.</span>\\n'); } else { flags.root=true; saveFlags(); print(out,'<span class="ok">[sudo] root access granted. Challenge 3/3 complete.</span>\\n'); } break;
    case 'exit': if(termRoot){ termRoot=false; setTermTitle(); print(out,'logout — back to anuj@ciago.\\n'); } else { print(out,'exit — closing this terminal tab.\\n'); closeTermTab(termActive); } break;
    case 'nmap': { const host=arg||'localhost'; print(out,'Starting Nmap 7.94 ( https://nmap.org ) — simulated scan, no real packets sent\\nNmap scan report for '+esc(host)+' (127.0.0.1)\\nHost is up (0.00042s latency).\\n\\nPORT     STATE SERVICE\\n22/tcp   open  ssh\\n80/tcp   open  http-portfolio\\n443/tcp  open  https\\n8080/tcp open  projects-api\\n\\nNmap done: 1 IP address (1 host up) scanned in 0.42 seconds\\n'); break; }"""
assert old in s; s = s.replace(old, new)

# COMMANDS: add the new commands so highlighting + completion know them
old = "const COMMANDS=['help','whoami','neofetch','ls','cd','pwd','cat','open','projects','experience','skills','education','contact','resume','clear','date','echo','sudo','matrix','hack','defend','scheduler','git','idor','ls -a','calc','notes','calendar','monitor','search','music','control'];"
new = "const COMMANDS=['help','whoami','neofetch','fastfetch','ls','cd','pwd','cat','tree','open','projects','experience','skills','education','contact','resume','clear','date','echo','sudo','exit','nmap','matrix','hack','defend','scheduler','git','idor','ls -a','ls -la','calc','notes','calendar','monitor','search','music','control'];"
assert old in s; s = s.replace(old, new)

p.write_text(s)
print('runCmd patched')
