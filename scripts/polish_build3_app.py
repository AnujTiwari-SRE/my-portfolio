#!/usr/bin/env python3
"""Build 3 patch 2: wire ChatGPT to /api/os/chat in js/app.js + deploy labels."""
import pathlib

ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")
P = ROOT / "js/app.js"
src = P.read_text()

# --- 1. copilotAsk helper (remote-first for 'ask', local for 'explain') ---
ASK_BLOCK = """let CO_HIST=[]; // short chat history sent to /api/os/chat (last 4 turns)
async function copilotAsk(q, mode){
  if(mode==='explain') return copilotAnswer(q, mode);
  try{
    const r=await fetch('/api/os/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:q, messages:CO_HIST.slice(-8)})});
    const d=await r.json();
    if(d && d.ok && d.answer){
      CO_HIST.push({role:'user',content:String(q).slice(0,1000)},{role:'assistant',content:String(d.answer).slice(0,4000)});
      if(CO_HIST.length>8) CO_HIST=CO_HIST.slice(-8);
      return d.answer;
    }
    throw new Error((d&&d.error)||('chat HTTP '+r.status));
  }catch(e){
    return copilotAnswer(q,'ask')+'\\n— Answered locally; NVIDIA chat is unavailable right now.';
  }
}
function renderCopilot(){"""
anchor = "function renderCopilot(){"
assert src.count(anchor) == 1, "renderCopilot anchor not unique"
assert "copilotAsk" not in src, "copilotAsk already present"
src = src.replace(anchor, ASK_BLOCK, 1)

# --- 2. renderCopilot go() goes remote ---
old_go = """  const go=(preset)=>{
    const inp=p.querySelector('#co-input');
    const q=(preset||inp.value||'').trim(); if(!q) return;
    inp.value='';
    addMsg(q,'user');
    const thinking=document.createElement('div'); thinking.className='co-msg co-ai'; thinking.textContent='Thinking…'; log.appendChild(thinking); log.scrollTop=log.scrollHeight;
    setTimeout(()=>{ thinking.textContent=copilotAnswer(q,'ask'); log.scrollTop=log.scrollHeight; }, 120);
  };"""
new_go = """  const go=async(preset)=>{
    const inp=p.querySelector('#co-input');
    const q=(preset||inp.value||'').trim(); if(!q) return;
    inp.value='';
    addMsg(q,'user');
    const thinking=document.createElement('div'); thinking.className='co-msg co-ai'; thinking.textContent='Thinking…'; log.appendChild(thinking); log.scrollTop=log.scrollHeight;
    await new Promise(rs=>setTimeout(rs,60));
    thinking.textContent=await copilotAsk(q,'ask'); log.scrollTop=log.scrollHeight;
  };"""
assert src.count(old_go) == 1, "go() block not found/unique"
src = src.replace(old_go, new_go, 1)

# --- 3. terminal ask goes remote too (explain stays a local doc lookup) ---
old_ask = """  print(out, esc(copilotAnswer(q, mode)).replace(/\\n/g,'<br>')+'\\n');"""
new_ask = """  print(out, esc(await copilotAsk(q, mode)).replace(/\\n/g,'<br>')+'\\n');"""
assert src.count(old_ask) == 1, "askCmd print not found/unique"
src = src.replace(old_ask, new_ask, 1)

# --- 4. deploy labels -> Build 3 NVIDIA Chat / run 47679826742 ---
assert src.count("Browser fix 10") == 2, "expected 2 label spots, got %d" % src.count("Browser fix 10")
assert src.count("47676677422") == 5, "expected 5 run-number spots, got %d" % src.count("47676677422")
src = src.replace("Browser fix 10", "Build 3 NVIDIA Chat")
src = src.replace("47676677422", "47679826742")

P.write_text(src)
print("js/app.js patched: copilotAsk + go() + askCmd + labels")
