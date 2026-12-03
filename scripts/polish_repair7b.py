#!/usr/bin/env python3
"""Repair 7b (user, 2026-12-03 21:21 IST) — two partial fails from the
Repair 7 browser check.

1. Dock handle still invisible: the ::before chevron tab is in the live
   CSS but never shows — a pseudo-element behind the glass panel is too
   easy to lose, so the handle becomes a REAL element: a 12px bright
   gradient tab with a white chevron, z-index above the panel, at the
   dock's right edge. The collapsed sliver grows 9px -> 12px to match.
   (The ::before rule is removed; the ::after hover catcher stays.)

2. Terminal has no command chaining: `cd /etc && cat hostname`
   printed "cd: no such directory: /etc && cat hostname" — runCmd took
   the whole line as one command's arguments. runCmd now splits the
   line on && and ; (quote-aware, so `ask 'a && b'` and quoted
   strings survive) and runs the parts in order, and the help text
   documents it.
"""
import io

def patch(path, old, new):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s :: %s' % (path, old[:80])
    assert s.count(old) == 1, 'NOT UNIQUE in %s :: %s (x%d)' % (path, old[:80], s.count(old))
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))
    print('patched %s :: %s' % (path, old[:70].replace('\n', ' ')))

HTML = 'index.html'
CSS = 'css/styles.css'
JS = 'js/app.js'

# --- 1. a real handle element, not a pseudo-element --------------------------
patch(HTML,
      '<div id="side-dock" aria-label="Applications dock"><div id="side-dock-items" role="list"></div></div>',
      '<div id="side-dock" aria-label="Applications dock"><div id="side-dock-items" role="list"></div><div id="side-dock-handle" aria-hidden="true">\u203a</div></div>')
patch(CSS,
      "#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 9px),-50%);z-index:40;transition:transform .28s cubic-bezier(.2,.8,.25,1)}\n"
      "#side-dock::before{content:'\u203a';position:absolute;right:0;top:50%;transform:translateY(-50%);width:9px;height:56px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:#fff;background:linear-gradient(180deg,#3584e4,#7c5cff);border-radius:0 6px 6px 0;box-shadow:0 0 12px rgba(53,132,228,.65);pointer-events:none}\n",
      "#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 12px),-50%);z-index:40;transition:transform .28s cubic-bezier(.2,.8,.25,1)}\n"
      "#side-dock-handle{position:absolute;right:0;top:50%;transform:translateY(-50%);width:12px;height:64px;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700;color:#fff;background:linear-gradient(180deg,#3584e4,#7c5cff);border-radius:0 8px 8px 0;box-shadow:0 0 14px rgba(53,132,228,.8);z-index:2;pointer-events:none}\n")

# --- 2. quote-aware && / ; chaining in the terminal ---------------------------
patch(JS,
      "function runCmd(out, raw){",
      "function splitCommands(raw){ /* Repair 7b: split on && and ; outside quotes, so `cd /etc && cat hostname` works */\n"
      "  const parts=[]; let cur='', q=null;\n"
      "  for(let i=0;i<raw.length;i++){ const ch=raw[i];\n"
      "    if(q){ cur+=ch; if(ch===q) q=null; }\n"
      "    else if(ch===\"'\"||ch==='\"'){ q=ch; cur+=ch; }\n"
      "    else if(ch==='&'&&raw[i+1]==='&'){ parts.push(cur); cur=''; i++; }\n"
      "    else if(ch===';'){ parts.push(cur); cur=''; }\n"
      "    else cur+=ch; }\n"
      "  if(cur.trim()||!parts.length) parts.push(cur);\n"
      "  return parts.map(p=>p.trim()).filter(Boolean);\n"
      "}\n"
      "function runCmd(out, raw){\n"
      "  const parts=splitCommands(raw);\n"
      "  if(parts.length>1){ parts.forEach(p=>runCmdOne(out,p)); return; }\n"
      "  runCmdOne(out, raw);\n"
      "}\n"
      "function runCmdOne(out, raw){")
patch(JS,
      "Full guide: cat instruction.txt  (also in Files → instruction.txt)\\n'); break;",
      "Chain commands with && or ; — they run in order (try: cd /etc && cat hostname)\\nFull guide: cat instruction.txt  (also in Files → instruction.txt)\\n'); break;")

print('repair 7b done')
