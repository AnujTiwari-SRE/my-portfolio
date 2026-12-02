import re

# Aero Phase 4, part 4 — Ctrl+K becomes a macOS Spotlight-style
# palette (user, 2026-11-30 20:48 IST): grouped results (Apps,
# Projects, Files, Commands, Skills) with section headers, arrow-key
# navigation, Enter to open, and a footer hint. The overlay itself
# goes Aero glass. Same data sources as before — only the presentation
# and keyboard flow change.

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

# 1) openSpotlight() helper: clears the query + selection, opens, focuses.
old = "  const tsearch=$('#task-search'); if(tsearch) tsearch.onclick=()=>{ $('#search-overlay').classList.add('on'); $('#search-input').focus(); };"
assert js.count(old) == 1, "task-search wiring (enterOS) not found"
js = js.replace(old, "  const tsearch=$('#task-search'); if(tsearch) tsearch.onclick=()=>openSpotlight();")
old = "$('#task-search').onclick=()=>{ $('#search-overlay').classList.add('on'); $('#search-input').focus(); };"
assert js.count(old) == 1, "task-search wiring (global) not found"
js = js.replace(old, "$('#task-search').onclick=()=>openSpotlight();")
old = "  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){ e.preventDefault(); $('#search-overlay').classList.add('on'); $('#search-input').focus(); }"
assert js.count(old) == 1, "Ctrl+K wiring not found"
js = js.replace(old, "  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){ e.preventDefault(); openSpotlight(); }")

# 2) Replace the flat input handler with the grouped Spotlight builder.
old = """$('#search-input').addEventListener('input', e=>{
  const q=e.target.value.toLowerCase(); const res=[];
  if(q){ D.projects.forEach(p=>{ if((p.name+' '+p.tagline+' '+p.tags.join(' ')).toLowerCase().includes(q)) res.push(['Project: '+p.name, ()=>openProject(p.slug)]); });
    Object.entries(D.skills).forEach(([k,v])=>{ v.forEach(s=>{ if(String(s).toLowerCase().includes(q)) res.push(['Skill: '+s+' ('+k+')', ()=>openWindow('about','About — Anuj Kumar Tiwari', aboutHTML())]); }); });
    ['about.txt','instruction.txt','experience.log','skills.json','education.txt','contact.txt','Anuj_Resume.pdf'].forEach(f=>{ if(f.includes(q)) res.push(['File: '+f, ()=>openFiles('/home/anuj')]); });
    [['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['System Monitor','monitor'],['File Search','search'],['Music Player','music'],['Control Center','control'],['Settings','settings'],['Scheduler Playground','scheduler']].forEach(([l,id])=>{ if(l.toLowerCase().includes(q)) res.push(['App: '+l, ()=>route(id)]); }); }
  $('#search-results').innerHTML = res.slice(0,12).map((r,i)=>'<button data-i="'+i+'">'+esc(r[0])+'</button>').join('') || (q?'<p class="muted">No results. Try “linux”, “ci”, “rust”, “go”.</p>':'');
  document.querySelectorAll('#search-results button').forEach(b=>b.onclick=()=>{ $('#search-overlay').classList.remove('on'); res[+b.dataset.i][1](); });
});"""
assert js.count(old) == 1, "search input handler not found"
js = js.replace(old, """let spotSel=0, spotItems=[];
function openSpotlight(){ const inp=$('#search-input'); if(inp){ inp.value=''; } spotItems=[]; spotSel=0; const r=$('#search-results'); if(r) r.innerHTML=''; $('#search-overlay').classList.add('on'); if(inp) inp.focus(); }
function spotlightGroups(q){
  const groups=[];
  const apps=[]; [['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['System Monitor','monitor'],['File Search','search'],['Music Player','music'],['Control Center','control'],['Settings','settings'],['Scheduler Playground','scheduler']].forEach(([l,id])=>{ if(l.toLowerCase().includes(q)) apps.push(['App: '+l, ()=>route(id)]); });
  if(apps.length) groups.push(['Apps', apps]);
  const projs=[]; D.projects.forEach(p=>{ if((p.name+' '+p.tagline+' '+p.tags.join(' ')).toLowerCase().includes(q)) projs.push(['Project: '+p.name, ()=>openProject(p.slug)]); });
  if(projs.length) groups.push(['Projects', projs]);
  const files=[]; ['about.txt','instruction.txt','experience.log','skills.json','education.txt','contact.txt','Anuj_Resume.pdf'].forEach(f=>{ if(f.includes(q)) files.push(['File: '+f, ()=>openFiles('/home/anuj')]); });
  if(files.length) groups.push(['Files', files]);
  const cmds=[]; COMMANDS.forEach(c=>{ if(c.toLowerCase().includes(q)) cmds.push(['Command: '+c, ()=>{ openTerminal(); const inp=document.querySelector('#term-input'); if(inp){ inp.value=c; inp.focus(); } }]); });
  if(cmds.length) groups.push(['Commands', cmds]);
  const skills=[]; Object.entries(D.skills).forEach(([k,v])=>{ v.forEach(s=>{ if(String(s).toLowerCase().includes(q)) skills.push(['Skill: '+s+' ('+k+')', ()=>openWindow('about','About — Anuj Kumar Tiwari', aboutHTML())]); }); });
  if(skills.length) groups.push(['Skills', skills]);
  return groups;
}
function markSpotSel(){ document.querySelectorAll('#search-results button').forEach((b,i)=>b.classList.toggle('sel', i===spotSel)); }
$('#search-input').addEventListener('input', e=>{
  const q=e.target.value.toLowerCase(); const groups=q?spotlightGroups(q):[];
  spotItems=[]; let html='';
  groups.forEach(([g,items])=>{ html+='<div class="spot-h">'+g+'</div>'; items.forEach(([label,run])=>{ const i=spotItems.length; spotItems.push(run); html+='<button data-i="'+i+'">'+esc(label)+'</button>'; }); });
  $('#search-results').innerHTML=html || (q?'<p class="muted">No results. Try "linux", "ci", "rust", "go".</p>':'');
  spotSel=0; markSpotSel();
  document.querySelectorAll('#search-results button').forEach(b=>b.onclick=()=>{ $('#search-overlay').classList.remove('on'); spotItems[+b.dataset.i](); });
});
$('#search-input').addEventListener('keydown', e=>{
  if(e.key==='ArrowDown'){ e.preventDefault(); if(spotItems.length){ spotSel=Math.min(spotItems.length-1, spotSel+1); markSpotSel(); } }
  else if(e.key==='ArrowUp'){ e.preventDefault(); if(spotItems.length){ spotSel=Math.max(0, spotSel-1); markSpotSel(); } }
  else if(e.key==='Enter'){ if(spotItems.length){ e.preventDefault(); $('#search-overlay').classList.remove('on'); spotItems[spotSel](); } }
});""")
open(js_path, "w", encoding="utf-8").write(js)
print("Spotlight palette built")

h_path = "index.html"
h = open(h_path, encoding="utf-8").read()
old = '<div id="search-overlay"><div id="search-box"><input id="search-input" placeholder="Search projects, skills, files…  (Esc to close)" aria-label="Search"><div id="search-results"></div></div></div>'
assert h.count(old) == 1, "search overlay HTML not found"
h = h.replace(old, '<div id="search-overlay"><div id="search-box"><input id="search-input" placeholder="Search apps, files, commands, projects…" aria-label="Search"><div id="search-results"></div><div id="search-foot">↑↓ navigate &nbsp;·&nbsp; Enter open &nbsp;·&nbsp; Esc close</div></div></div>')
open(h_path, "w", encoding="utf-8").write(h)
print("Spotlight footer hint added")

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()
old = "#search-box{width:min(620px,92vw);background:#28282d;border:1px solid rgba(255,255,255,.09);border-radius:14px;padding:14px;box-shadow:0 25px 50px -12px rgba(0,0,0,.55)}"
assert css.count(old) == 1, "search-box rule not found"
css = css.replace(old, "#search-box{width:min(620px,92vw);background:rgba(35,38,51,.88);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:14px;box-shadow:0 25px 50px -12px rgba(0,0,0,.55)}")
old = "#search-results button{display:block;width:100%;text-align:left;background:none;border:0;color:var(--text);padding:8px;border-radius:8px}"
assert css.count(old) == 1, "search-results button rule not found"
css = css.replace(old, old + """
#search-results button.sel{background:rgba(34,211,238,.18)}
.spot-h{font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin:10px 8px 4px}
#search-foot{font-size:11px;color:var(--muted);text-align:center;margin-top:10px}""")
open(css_path, "w", encoding="utf-8").write(css)
print("Spotlight CSS added")

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "  test('Phase 4 glass widgets: monitor card + calendar + music on the desktop', () => {"
assert t.count(anchor) == 1, "spotlight test anchor not found"
t = t.replace(anchor, """  test('Phase 4 Ctrl+K Spotlight: grouped results, arrow-key navigation, Enter to open', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    assert.ok(js.includes('function spotlightGroups(q)'), 'results are grouped');
    assert.ok(js.includes("groups.push(['Apps', apps])"), 'Apps group exists');
    assert.ok(js.includes("groups.push(['Projects', projs])"), 'Projects group exists');
    assert.ok(js.includes("groups.push(['Files', files])"), 'Files group exists');
    assert.ok(js.includes("groups.push(['Commands', cmds])"), 'Commands group exists');
    assert.ok(js.includes("['App: '+l, ()=>route(id)]"), 'Ctrl+K still indexes the new apps');
    assert.ok(js.includes("e.key==='ArrowDown'"), 'down arrow moves the selection');
    assert.ok(js.includes("e.key==='ArrowUp'"), 'up arrow moves the selection');
    assert.ok(js.includes('function markSpotSel()'), 'the selection is highlighted');
    assert.ok(js.includes('function openSpotlight()'), 'opening the palette clears the query');
    assert.ok(html.includes('id="search-foot"'), 'the palette shows its keyboard hints');
    assert.ok(css.includes('.spot-h{'), 'group headers are styled');
    assert.ok(css.includes('#search-results button.sel{'), 'the selected row is highlighted');
  });
""" + anchor)
open(t_path, "w", encoding="utf-8").write(t)
print("Spotlight tests added")
