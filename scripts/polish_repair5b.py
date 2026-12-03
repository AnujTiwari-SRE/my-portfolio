#!/usr/bin/env python3
"""Repair round 5b (user, 2026-12-03): Copilot looks like Copilot,
answers from the user's project data only.

- Rebuilds the popover as a Copilot-style chat panel: logo header,
  greeting, suggestion chips, user/assistant bubbles, input bar with
  a round send button at the bottom.
- Adds copilotAnswer(q, mode): a LOCAL answer engine over the loaded
  data/*.json (D) — no network, no LLM, no guessing. It answers
  about projects, experience, skills, education, contact, open
  source, Ciago, the hybrid scheduler and CNCP, and explains terminal
  commands from CO_CMD_DOCS. Anything else gets an honest boundary.
- The terminal `ask` / `explain` commands now use the same engine
  instead of POSTing /api/os/ai (which could reach a general LLM).
  The worker route is left in place, unused by the client.
"""
import io

JS = 'js/app.js'
CSS = 'css/styles.css'

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s: %s' % (path, old[:90])
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

def splice(path, start_marker, end_marker, new_text):
    s = io.open(path, encoding='utf-8').read()
    a = s.index(start_marker)
    b = s.index(end_marker, a)
    s = s[:a] + new_text + s[b:]
    io.open(path, 'w', encoding='utf-8').write(s)
    print('spliced', path, '::', start_marker[:50])

NEW_ENGINE = r'''const CO_CMD_DOCS={
  help:'help — lists every terminal command. Type it any time you are lost.',
  open:'open <id|name> — opens an app or a project window. Try: open files, open monitor, open 2.',
  ls:'ls — lists files in the current folder. ls -a shows hidden files too (try it in ~).',
  cd:'cd <folder> — moves into a folder. cd .. goes back up.',
  cat:'cat <file> — shows a file. Try: cat about.txt, cat .flag.txt (after ls -a).',
  pwd:'pwd — prints the folder you are in.',
  tree:'tree — shows the folder structure.',
  dnf:'dnf list | search <word> | info <repo> | install <repo> — the package manager for Anuj\u2019s projects. dnf install <name> puts a shortcut on the Desktop.',
  ask:'ask "<question>" — asks Copilot about Anuj\u2019s projects, experience and skills. Answers come only from the portfolio data.',
  explain:'explain "<command>" — explains what a terminal command does in Ciago OS.',
  secaudit:'secaudit <domain> — audits a site\u2019s security headers and TLS, then grades it.',
  'ssh-keygen':'ssh-keygen -t ed25519 — creates a real Ed25519 key pair in ~/.ssh using Web Crypto.',
  jwt:'jwt decode <token> — decodes a JWT header and payload in the browser.',
  sha256sum:'sha256sum <file|string> — hashes a file or a string with SHA-256.',
  journalctl:'journalctl [-n N] [-r] — reads the Ciago OS journal log.',
  session:'session share — copies a link that reopens this desktop session.',
  btop:'btop — the real system monitor inside the terminal. Press q to quit.',
  scheduler:'scheduler — the hybrid local+cloud scheduler playground. Fill local first, burst the rest.',
  git:'git log --career — shows Anuj\u2019s career as a git log.',
  sudo:'sudo — the first Hacker Mode step is to run it. (It is a game, not real root.)',
  nmap:'nmap <host> — scans a host\u2019s common ports (simulated).',
  dig:'dig <domain> — looks up a domain\u2019s DNS records.',
  curl:'curl ifconfig.me — shows your public IP. curl -I <url> shows headers.',
  systemctl:'systemctl status — shows which Ciago OS services are up.',
  sendmail:'sendmail <to> \'<subject>\' \'<message>\' — sends a mail from the terminal.',
  mail:'mail — reads your mail.',
  wall:'wall \'<message>\' — writes a message on the desktop wall.',
  matrix:'matrix — the Matrix rain effect in the terminal.',
  hack:'hack — starts the defend-the-system game.',
  defend:'defend — the defence game: block the attacking IP.',
  idor:'idor — the campus-meet IDOR lab (try /order/B-2002 as A).',
  calc:'calc — the Calculator app. Also: open calc.',
  notes:'notes — the Notes app, saved in this browser.',
  calendar:'calendar — the Calendar app (real date, IST).',
  monitor:'monitor — the System Monitor app (Task Manager style).',
  search:'search <text> — searches files, projects, skills and commands.',
  music:'music — the Music Player app (3 demo synth tracks).',
  control:'control — opens the Action Center: quick settings + notifications.',
  whoami:'whoami — prints who you are logged in as (anuj).',
  neofetch:'neofetch — the Ciago OS system summary.',
  clear:'clear — clears the terminal.',
  date:'date — the current date and time.',
  echo:'echo <text> — prints text back.',
  exit:'exit — closes the terminal window.',
  projects:'projects — lists all 8 projects.',
  experience:'experience — shows Anuj\u2019s work history.',
  skills:'skills — shows Anuj\u2019s skills.',
  education:'education — shows Anuj\u2019s education.',
  contact:'contact — shows how to reach Anuj.',
  resume:'resume — opens Anuj\u2019s resume PDF.',
  touch:'touch <file> — creates an empty file on the Desktop.',
  mkdir:'mkdir <folder> — creates a folder on the Desktop.',
  rm:'rm <file> — deletes a file from the Desktop.',
  dmesg:'dmesg — the kernel ring buffer (simulated).'
};
function copilotAnswer(q, mode){
  const s=String(q||'').toLowerCase().trim();
  if(mode==='explain'){
    const word=s.replace(/["']/g,'').trim().split(/\s+/).pop();
    for(const k of Object.keys(CO_CMD_DOCS)){ if(word===k||s.indexOf(k)!==-1) return CO_CMD_DOCS[k]; }
    return "No doc for '"+word+"'. Try: explain \"dnf install\", explain \"secaudit\", explain \"ssh-keygen\" — or type help for the full list.";
  }
  const projs=D.projects||[];
  const projLine=p=>'• '+p.name+' — '+(p.tagline||p.description||'');
  const techs=['rust','go','typescript','javascript','python','react','next.js','node','postgresql','mongo','redis','kubernetes','docker','linux','tailwind'];
  const tech=techs.find(t=>s.indexOf(t)!==-1);
  if(tech && /(project|use|built|made|stack)/.test(s)){
    const hits=projs.filter(p=>((p.name||'')+' '+(p.description||'')+' '+((p.stack||[]).join(' '))+' '+((p.tags||[]).join(' '))).toLowerCase().indexOf(tech)!==-1);
    if(hits.length) return 'Projects using '+tech+':\n'+hits.map(projLine).join('\n');
    return 'No project here mentions '+tech+'.\nAll projects:\n'+projs.map(p=>'• '+p.name).join('\n');
  }
  if(/(project|built|portfolio)/.test(s)){
    const hit=projs.find(p=>s.indexOf((p.name||'').toLowerCase())!==-1||(p.slug&&s.indexOf(p.slug)!==-1));
    if(hit) return hit.name+' — '+(hit.description||hit.tagline||'')+'\nStack: '+((hit.stack||[]).join(', ')||'—')+(hit.liveUrl?'\nLive: '+hit.liveUrl:'')+(hit.githubUrl?'\nCode: '+hit.githubUrl:'');
    return "Anuj's projects:\n"+projs.map(projLine).join('\n')+'\nOpen one with: open <name>';
  }
  if(/(experience|job|career|work history|jio|microtex|synapse)/.test(s)){
    return 'Experience:\n'+(D.experience||[]).map(e=>'• '+e.company+' ('+e.period+')'+(e.points&&e.points[0]?'\n  '+e.points[0]:'')).join('\n');
  }
  if(/(skill|stack|tech|language)/.test(s)){
    const sk=D.skills||{};
    return 'Skills:\n'+Object.keys(sk).map(k=>'• '+k+': '+[].concat(sk[k]).join(', ')).join('\n');
  }
  if(/(education|degree|college|cdac|study|studied)/.test(s)){
    return 'Education:\n'+(D.education||[]).map(e=>'• '+e.course+' — '+e.institution+' ('+e.period+')').join('\n');
  }
  if(/(contact|email|hire|phone|linkedin|reach)/.test(s)){
    const p=D.profile||{};
    const li=(D.socials||[]).find(x=>/linkedin/i.test(x.label||''));
    return 'Hire Anuj:\n• Email: '+(p.email||'—')+'\n• Phone: '+(p.phone||'—')+'\n• LinkedIn: '+(li?li.url:'—')+'\n• Location: '+(p.location||'Bangalore, India');
  }
  if(/(github|open source|contribut|pull request)/.test(s)){
    const o=D.opensource||{};
    return 'Open source: '+(o.opened||0)+' PRs opened, '+(o.merged||0)+' merged, goal '+(o.goalMerged||100)+' merged.'+(o.summary?'\n'+o.summary:'');
  }
  if(/(ciago|company|founder|startup)/.test(s)){
    const c=D.company||{};
    return (c.name||'Ciago Technologies')+' — founded '+(c.founded||2026)+' by '+(c.founder||'Anuj Kumar Tiwari')+'. Products: '+((c.products||[]).map(x=>x.name||x.title||'').filter(Boolean).join(', ')||'local-ci, CoveStack, CNCP');
  }
  if(/(scheduler|hybrid|local.*cloud|burst)/.test(s)){
    return 'Hybrid scheduler: fills cheap local compute first, splits splittable jobs, bursts only the overflow to cloud. Verified run: 16 local cores, 4 jobs totalling 44 cores — $4.40 hybrid vs $7.20 all-cloud (38.9% saving). Built in Rust and Go. Try the playground: open scheduler';
  }
  if(/(cncp|any device|cloud os)/.test(s)){
    return 'Ciago CNCP (Cloud Native Computing Platform): “any device becomes any computer” — Cloud OS + hybrid local/cloud execution. Phase 0 MVP: one Windows user, one cloud GPU workspace, Blender viewport-only, checkpoint/resume, per-second billing.';
  }
  if(/(who are you|about|yourself|introduce|who is anuj)/.test(s)){
    const p=D.profile||{};
    return 'I am Copilot inside Ciago OS — the portfolio desktop of '+(p.name||'Anuj Kumar Tiwari')+', '+(p.summary||'Software Engineer in Bangalore and Founder of Ciago Technologies (2026–)')+'. Ask me about projects, experience, skills, or type help for terminal commands.';
  }
  if(/^(hi|hello|hey)\b/.test(s)) return 'Hello! Ask me about Anuj\u2019s projects, experience, skills, the hybrid scheduler, or how to use a terminal command — e.g. “what projects use Rust?”';
  return 'I only know about Anuj\u2019s projects, experience, skills, education and open source — everything comes from his portfolio data, not the web. Try: “what projects use Rust?”, “show Anuj\u2019s experience”, or “how do I hire Anuj?”';
}
function renderCopilot(){
  const p=document.getElementById('copilot-popover'); if(!p) return;
  p.innerHTML='<div class="co-head"><span class="co-logo"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8L12 2zM19 14l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6z" fill="#fff"/></svg></span><div><b>Copilot</b><i>Anuj\u2019s projects only — no web, no guessing</i></div><button class="co-x" id="co-close" aria-label="Close Copilot">\u00d7</button></div>'
    +'<div class="co-greet">Hi, I\u2019m Copilot. Ask me anything about Anuj\u2019s work — projects, experience, skills, open source.</div>'
    +'<div class="co-log" id="co-log"></div>'
    +'<div class="co-chips">'
    +'<button class="co-chip" data-q="What projects use Rust?">What projects use Rust?</button>'
    +'<button class="co-chip" data-q="Show Anuj\u2019s experience">Show Anuj\u2019s experience</button>'
    +'<button class="co-chip" data-q="What skills does Anuj have?">What skills does Anuj have?</button>'
    +'<button class="co-chip" data-q="How do I hire Anuj?">How do I hire Anuj?</button>'
    +'</div>'
    +'<div class="co-row"><input id="co-input" placeholder="Ask Copilot…" aria-label="Ask Copilot"><button class="btn co-send" id="co-ask" aria-label="Send">\u2191</button></div>';
  const log=p.querySelector('#co-log');
  const addMsg=(txt,who)=>{ const d=document.createElement('div'); d.className='co-msg co-'+who; d.textContent=txt; log.appendChild(d); log.scrollTop=log.scrollHeight; };
  const go=(preset)=>{
    const inp=p.querySelector('#co-input');
    const q=(preset||inp.value||'').trim(); if(!q) return;
    inp.value='';
    addMsg(q,'user');
    const thinking=document.createElement('div'); thinking.className='co-msg co-ai'; thinking.textContent='Thinking…'; log.appendChild(thinking); log.scrollTop=log.scrollHeight;
    setTimeout(()=>{ thinking.textContent=copilotAnswer(q,'ask'); log.scrollTop=log.scrollHeight; }, 120);
  };
  p.querySelector('#co-ask').onclick=()=>go();
  p.querySelector('#co-close').onclick=()=>{ p.style.display='none'; };
  p.querySelector('#co-input').addEventListener('keydown',e=>{ if(e.key==='Enter') go(); e.stopPropagation(); });
  p.querySelectorAll('.co-chip').forEach(c=>c.onclick=()=>go(c.dataset.q));
}
'''

NEW_ASK = r'''async function askCmd(out, raw, mode){
  const q=splitQuoted(raw.slice(mode==='ask'?4:8)).join(' ').trim();
  if(!q){ print(out, mode==='ask'?'usage: ask "<question>"\n':'usage: explain "<command>"\n'); return; }
  print(out, esc(copilotAnswer(q, mode)).replace(/\n/g,'<br>')+'\n');
}
'''

# --- replace renderCopilot (engine + new UI) ---
splice(JS, 'function renderCopilot(){', 'async function pkgFetch', NEW_ENGINE)
# --- ask/explain use the local engine ---
splice(JS, 'async function askCmd', 'async function secauditCmd', NEW_ASK)
# --- popover shows as flex now ---
patch(JS,
      "function toggleCopilot(){ const p=document.getElementById('copilot-popover'); if(!p) return; if(p.style.display==='block'){ p.style.display='none'; return; } renderCopilot(); p.style.display='block';",
      "function toggleCopilot(){ const p=document.getElementById('copilot-popover'); if(!p) return; if(p.style.display==='flex'){ p.style.display='none'; return; } renderCopilot(); p.style.display='flex';")
patch(JS,
      "document.addEventListener('click', e=>{ const cp=document.getElementById('copilot-popover'); if(cp && cp.style.display==='block' && !cp.contains(e.target) && !e.target.closest('#task-copilot')) cp.style.display='none'; });",
      "document.addEventListener('click', e=>{ const cp=document.getElementById('copilot-popover'); if(cp && cp.style.display==='flex' && !cp.contains(e.target) && !e.target.closest('#task-copilot')) cp.style.display='none'; });")

# --- Copilot chat styles (replace the old h3 / input-row / answer styles) ---
patch(CSS,
      "#copilot-popover{width:380px;max-width:94vw;padding:14px}\n#copilot-popover h3{margin:0 0 8px;font-size:14px}\n#copilot-popover .co-row{display:flex;gap:8px}\n#copilot-popover input{flex:1;background:#1e1e22;border:1px solid rgba(255,255,255,.15);border-radius:9px;color:#fff;padding:9px 11px;font:inherit;font-size:13.5px;outline:none}\n#copilot-popover input:focus{border-color:#3584e4}\n#copilot-popover .co-ans{margin-top:10px;font-size:13.5px;line-height:1.5;color:#e8e8e8;white-space:pre-wrap}\n#copilot-popover .co-hint{margin-top:8px;font-size:12px;color:#9a9996}",
      "#copilot-popover{width:420px;max-width:94vw;padding:0;overflow:hidden;background:rgba(35,38,51,.92);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-radius:16px;display:flex;flex-direction:column;max-height:min(600px,calc(100vh - 90px))}\n.co-head{display:flex;align-items:center;gap:10px;padding:14px 16px 10px}\n.co-logo{width:32px;height:32px;flex:none;border-radius:9px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#60CDFF,#8B7CFF 55%,#FF7AC6)}\n.co-logo svg{width:20px;height:20px}\n.co-head b{font-size:15px;display:block}\n.co-head i{font-style:normal;font-size:11.5px;color:var(--muted);display:block}\n.co-x{margin-left:auto;background:transparent;border:0;color:var(--muted);font-size:20px;cursor:pointer;padding:2px 6px;border-radius:6px}\n.co-x:hover{background:rgba(255,255,255,.1);color:var(--text)}\n.co-greet{padding:0 16px 10px;font-size:13.5px;line-height:1.5;color:var(--text-secondary)}\n.co-log{flex:1;min-height:120px;max-height:300px;overflow-y:auto;padding:4px 16px;display:flex;flex-direction:column;gap:8px}\n.co-msg{max-width:88%;padding:9px 12px;border-radius:14px;font-size:13.5px;line-height:1.5;white-space:pre-wrap;word-break:break-word}\n.co-user{align-self:flex-end;background:linear-gradient(135deg,#2E7CF6,#5B8DEF);color:#fff;border-bottom-right-radius:4px}\n.co-ai{align-self:flex-start;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.09);color:var(--text);border-bottom-left-radius:4px}\n.co-chips{display:flex;flex-wrap:wrap;gap:6px;padding:10px 16px}\n.co-chip{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);color:var(--text);border-radius:999px;padding:6px 12px;font-size:12.5px;cursor:pointer;text-align:left}\n.co-chip:hover{background:rgba(255,255,255,.14)}\n#copilot-popover .co-row{display:flex;gap:8px;align-items:center;padding:12px 16px;border-top:1px solid rgba(255,255,255,.1)}\n#copilot-popover input{flex:1;background:#1e1e22;border:1px solid rgba(255,255,255,.15);border-radius:999px;color:#fff;padding:10px 14px;font:inherit;font-size:13.5px;outline:none}\n#copilot-popover input:focus{border-color:#3584e4}\n#copilot-popover .co-row .co-send{margin-top:0;width:36px;height:36px;flex:none;border-radius:50%;padding:0;font-size:16px;display:inline-flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#2E7CF6,#8B7CFF)}")
patch(CSS,
      "#copilot-popover .co-row{align-items:center}\n#copilot-popover .co-row .btn{margin-top:0;padding:9px 16px;font-size:13.5px}",
      "#copilot-popover .co-row{align-items:center}")
print('repair 5b done')
