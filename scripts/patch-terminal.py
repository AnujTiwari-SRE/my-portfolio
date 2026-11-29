import pathlib

p = pathlib.Path('js/app.js'); s = p.read_text()

# ---------- VFS: experience + skills dirs, resume.md ----------
old = """const VFS = {
 '/home/anuj': ['about.txt','instruction.txt','experience.log','skills.json','stats.txt','education.txt','contact.txt','Anuj_Resume.pdf','.flag.txt','projects'],
 '/home/anuj/projects': []
};"""
new = """const VFS = {
 '/home/anuj': ['about.txt','instruction.txt','experience.log','skills.json','stats.txt','education.txt','contact.txt','resume.md','Anuj_Resume.pdf','.flag.txt','projects','experience','skills'],
 '/home/anuj/projects': [],
 '/home/anuj/experience': ['jio.log','microtex.log','synapsesphere.log'],
 '/home/anuj/skills': ['languages.txt','tools.txt']
};"""
assert old in s; s = s.replace(old, new)

old = """  if(name==='Anuj_Resume.pdf') return 'PDF — click Download / View below.';"""
new = """  if(name==='Anuj_Resume.pdf') return 'PDF — click Download / View below.';
  if(name==='resume.md'){ const x=D.profile; return '# '+x.name+'\\n\\n'+x.title+' · '+x.location+'\\n\\n'+x.summary+'\\n\\nExperience: Jio (Mar–Jul 2026), Microtex (Sep 2025–Feb 2026), Synapsesphere (Sep 2024–Dec 2024).\\nFull PDF: Anuj_Resume.pdf'; }
  if(name==='jio.log'||name==='microtex.log'||name==='synapsesphere.log'){ const e=D.experience.find(x=>x.company.toLowerCase().includes(name.split('.')[0])); if(e) return e.period+' | '+e.role+' — '+e.company+'\\n'+e.points.map(x=>'  - '+x).join('\\n'); return '(empty file)'; }
  if(name==='languages.txt') return (D.skills.languages||D.skills.Languages||[]).join(', ')||Object.entries(D.skills).map(([k,v])=>k+': '+v.join(', ')).join('\\n');
  if(name==='tools.txt') return (D.skills.tools||D.skills.Tools||[]).join(', ')||'(see skills.json)';"""
assert old in s; s = s.replace(old, new)

# ---------- Terminal: Kali two-line prompt + tabs + theme pill + highlighting ----------
old_fn_start = s.index("function openTerminal(){")
old_fn_end = s.index("function print(out, html)")
new_term = '''/* ---------- Terminal: Kali Linux Zsh + QTerminal-style interface (Libadwaita frame) ---------- */
let termRoot=false, termTheme=localStorage.getItem('ciago_term_theme')||'kali';
let termTabs=[], termActive=0;
function termPath(c){ return c==='/home/anuj'?'~':('~'+c.slice(10)); }
function kaliPromptHTML(c, root){
  const u=root?'root':'anuj', uc=root?'#ef4444':'#2ecc71', br=root?'#2ecc71':'#2777ff', p2=root?'#ef4444':'#2777ff';
  return '<span style="color:'+br+'">\\u250c\\u2500\\u2500(</span><span style="color:'+uc+';font-weight:700">'+u+'\\u327fciago</span><span style="color:'+br+'">)-[</span><span style="color:#f4f4f5;font-weight:700">'+esc(termPath(c))+'</span><span style="color:'+br+'">]</span>\\n<span style="color:'+p2+'">\\u2514\\u2500'+(root?'#':'$')+' </span>';
}
function kaliPromptLine1(c, root){
  const u=root?'root':'anuj', uc=root?'#ef4444':'#2ecc71', br=root?'#2ecc71':'#2777ff';
  return '<span style="color:'+br+'">\\u250c\\u2500\\u2500(</span><span style="color:'+uc+';font-weight:700">'+u+'\\u327fciago</span><span style="color:'+br+'">)-[</span><span style="color:#f4f4f5;font-weight:700">'+esc(termPath(c))+'</span><span style="color:'+br+'">]</span>';
}
function termTabLabel(t){ return (t.root?'root':'anuj')+'@ciago: '+termPath(t.cwd); }
function setTermTitle(){ const w=windows['terminal']; if(!w) return; const t=w.querySelector('.win-title-text'); if(t) t.textContent=termTabLabel({root:termRoot,cwd:cwd}); const tb=w.querySelector('#term-prompt1'); if(tb) tb.innerHTML=kaliPromptLine1(cwd,termRoot); const p2=w.querySelector('#term-prompt2'); if(p2){ p2.textContent='\\u2514\\u2500'+(termRoot?'#':'$')+' '; p2.style.color=termRoot?'#ef4444':'#2777ff'; } const th=w.querySelector('#term-theme'); if(th) th.textContent=termTheme==='kali'?'Kali Dark':'Adwaita Dark'; }
function saveTermTab(){ if(!termTabs[termActive]) return; const out=document.querySelector('#term-out'), inp=document.querySelector('#term-input'); const t=termTabs[termActive]; t.cwd=cwd; t.root=termRoot; t.hist=[...termHist]; t.histIdx=histIdx; if(out) t.outHTML=out.innerHTML; if(inp) t.input=inp.value; }
function loadTermTab(i){
  saveTermTab(); termActive=i; const t=termTabs[i]; if(!t) return;
  cwd=t.cwd; termRoot=t.root; termHist=[...t.hist]; histIdx=t.histIdx;
  const out=document.querySelector('#term-out'), inp=document.querySelector('#term-input');
  if(out) out.innerHTML=t.outHTML||'';
  if(inp){ inp.value=t.input||''; renderTermHL(); inp.focus(); }
  setTermTitle(); renderTermTabs();
}
function renderTermTabs(){
  const bar=document.querySelector('#term-tabs'); if(!bar) return;
  bar.innerHTML=termTabs.map((t,i)=>'<button class="term-tab'+(i===termActive?' on':'')+'" data-tab="'+i+'">'+esc(termTabLabel(t))+(termTabs.length>1?' <b data-x="'+i+'" title="Close tab">\\u00d7</b>':'')+'</button>').join('');
  bar.querySelectorAll('.term-tab').forEach(b=>b.onclick=e=>{ if(e.target.dataset.x!==undefined){ closeTermTab(+e.target.dataset.x); return; } loadTermTab(+b.dataset.tab); });
}
function closeTermTab(i){
  if(termTabs.length<=1){ closeWin('terminal'); termTabs=[]; termActive=0; return; }
  termTabs.splice(i,1); if(termActive>=termTabs.length) termActive=termTabs.length-1;
  const t=termTabs[termActive]; cwd=t.cwd; termRoot=t.root; termHist=[...t.hist]; histIdx=t.histIdx;
  const out=document.querySelector('#term-out'); if(out) out.innerHTML=t.outHTML||'';
  const inp=document.querySelector('#term-input'); if(inp) inp.value=t.input||'';
  setTermTitle(); renderTermTabs(); renderTermHL();
}
function newTermTab(){
  saveTermTab();
  termTabs.push({cwd:'/home/anuj',root:false,hist:[],histIdx:0,outHTML:'<span class="ok">Ciago OS 1.0 (security edition) — type help, or try launch projects</span>\\nType <b>help</b> for commands. Recruiter? <b>resume</b> opens the PDF in 1 click.\\n',input:''});
  loadTermTab(termTabs.length-1);
}
function termSuggest(){
  const inp=document.querySelector('#term-input'); if(!inp) return '';
  const v=inp.value; const word=v.split(' ').pop(); if(!word) return '';
  const cands=[...termHist].reverse().concat([...COMMANDS,...fileList(cwd),...D.projects.map(x=>x.slug)]);
  const m=cands.find(c=>c.startsWith(word) && c!==word);
  return m?m.slice(word.length):'';
}
function renderTermHL(){
  const inp=document.querySelector('#term-input'), hl=document.querySelector('#term-hl'); if(!inp||!hl) return;
  const v=inp.value; const sug=termSuggest();
  let html='';
  if(v){
    const toks=v.split(/(\\s+)/);
    let first=true;
    toks.forEach(tok=>{
      if(!tok) return;
      if(/^\\s+$/.test(tok)){ html+=esc(tok); return; }
      if(first){ first=false; const cmd=tok.replace(/^sudo\\s+/, ''); html+='<span style="color:'+(COMMANDS.includes(tok)||COMMANDS.includes(cmd)?'#4ade80':'#f87171')+'">'+esc(tok)+'</span>'; return; }
      if(tok.startsWith('-')) html+='<span style="color:#38bdf8">'+esc(tok)+'</span>';
      else if(/^["\\'].*["\\']$/.test(tok)) html+='<span style="color:#facc15">'+esc(tok)+'</span>';
      else html+=esc(tok);
    });
  }
  if(sug) html+='<span style="color:#6b7280">'+esc(sug)+'</span>';
  hl.innerHTML=html||'&nbsp;';
}
function openTerminal(){
  const existed=!!windows['terminal'];
  const win=openWindow('terminal','Terminal', '<div id="term"><div id="term-tabs"></div><div id="term-out"></div><div id="term-line"><div id="term-prompt1"></div><div id="term-line2"><span id="term-prompt2"></span><span class="term-input-wrap"><span id="term-hl"></span><input id="term-input" autocomplete="off" spellcheck="false" aria-label="Terminal input"></span></div></div></div>', 720, 460);
  win.classList.add('term-window');
  const bar=win.querySelector('.win-title');
  if(!bar.dataset.termHdr){
    bar.dataset.termHdr='1';
    const left=document.createElement('span'); left.className='term-hdr-left';
    left.innerHTML='<button id="term-newtab" title="New tab" aria-label="New tab">+</button><button id="term-theme" title="Terminal theme"></button>';
    bar.insertBefore(left, bar.firstChild);
    left.querySelector('#term-newtab').onclick=()=>newTermTab();
    left.querySelector('#term-theme').onclick=()=>{ termTheme=termTheme==='kali'?'adwaita':'kali'; localStorage.setItem('ciago_term_theme',termTheme); applyTermTheme(); };
  }
  const out=win.querySelector('#term-out'), inp=win.querySelector('#term-input');
  if(!termTabs.length){ termTabs=[{cwd:cwd,root:termRoot,hist:[...termHist],histIdx:histIdx,outHTML:'',input:''}]; termActive=0; }
  if(!out.dataset.init){ out.dataset.init='1';
    out.innerHTML='<span class="ok">Ciago OS 1.0 (security edition) — type help, or try launch projects</span>\\n';
    print(out,'Type <b>help</b> for commands. Recruiter? <b>resume</b> opens the PDF in 1 click.\\n');
    termTabs[0].outHTML=out.innerHTML;
  }
  applyTermTheme(); renderTermTabs(); setTermTitle(); renderTermHL();
  inp.focus();
  inp.oninput=()=>renderTermHL();
  inp.onkeydown=e=>{
    if(e.key==='Enter'){ const cmd=inp.value.trim(); print(out,kaliPromptHTML(cwd,termRoot)+esc(cmd)+'\\n'); if(cmd) termHist.push(cmd); histIdx=termHist.length; inp.value=''; renderTermHL(); runCmd(out,cmd); out.scrollTop=out.scrollHeight; }
    else if(e.key==='ArrowUp'){ e.preventDefault(); if(histIdx>0){ histIdx--; inp.value=termHist[histIdx]||''; renderTermHL(); } }
    else if(e.key==='ArrowDown'){ e.preventDefault(); histIdx=Math.min(termHist.length, histIdx+1); inp.value=termHist[histIdx]||''; renderTermHL(); }
    else if(e.key==='Tab'){ e.preventDefault(); const sug=termSuggest(); if(sug){ inp.value+=sug; renderTermHL(); return; } const v=inp.value; const cands=[...COMMANDS,...fileList(cwd),...D.projects.map(p=>p.slug)]; const m=cands.find(c=>c.startsWith(v.split(' ').pop())); if(m){ const parts=v.split(' '); parts[parts.length-1]=m; inp.value=parts.join(' '); renderTermHL(); } }
    else if(e.key==='ArrowRight'){ const sug=termSuggest(); if(sug && inp.selectionStart===inp.value.length){ e.preventDefault(); inp.value+=sug; renderTermHL(); } }
    else if(e.key==='l'&&e.ctrlKey){ e.preventDefault(); out.innerHTML=''; }
  };
  win.addEventListener('click',()=>inp.focus());
}
function applyTermTheme(){ const t=document.querySelector('#term'); if(!t) return; t.classList.toggle('term-kali', termTheme==='kali'); t.classList.toggle('term-adwaita', termTheme==='adwaita'); const th=document.querySelector('#term-theme'); if(th) th.textContent=termTheme==='kali'?'Kali Dark':'Adwaita Dark'; }
'''
s = s[:old_fn_start] + new_term + s[old_fn_end:]
p.write_text(s)
print('terminal functions replaced')
