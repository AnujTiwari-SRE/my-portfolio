#!/usr/bin/env python3
"""Repair round 4 (browser verification 2026-12-03 15:18-15:22 IST).

1. Performance chart still a short strip: my Repair 3 rule
   `#tm-canvas{height:100%}` was overridden by a LATER older rule
   `#tm-canvas{width:100%;height:220px;...}` (and 160px under 700px).
   Merge them into one rule with height:100%, keeping the background,
   border, radius and cursor from the old rule.
2. GPU card read "No adapter" in the cloud browser: headless Chromium
   gives no WebGPU adapter. Fall back to the WebGL renderer string
   (WEBGL_debug_renderer_info) — real hardware info, widely available —
   before giving up with "No GPU info available".
"""
import io

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s: %s' % (path, old[:90])
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

# --- 1. one canvas rule, height 100% ---
patch('css/styles.css',
      "#tm-canvas{width:100%;height:100%;display:block}\n#tm-canvas{width:100%;height:220px;background:rgba(0,0,0,.25);border:1px solid var(--divider);border-radius:8px;cursor:crosshair;display:block}",
      "#tm-canvas{width:100%;height:100%;background:rgba(0,0,0,.25);border:1px solid var(--divider);border-radius:8px;cursor:crosshair;display:block}")
patch('css/styles.css',
      "  #tm-canvas{height:160px}",
      "  #tm-canvas{height:100%}")

# --- 2. GPU: WebGL renderer fallback ---
old_gpu = """function loadGpuInfo(){
  if(gpuLoading) return; gpuLoading=true;
  const done=(txt)=>{ gpuInfo=txt; renderGpuCard(); };
  try{
    if(!navigator.gpu){ done('WebGPU unavailable'); return; }
    navigator.gpu.requestAdapter().then(async ad=>{
      if(!ad){ done('No adapter'); return; }
      let info=null;
      try{ info=ad.requestAdapterInfo?await ad.requestAdapterInfo():ad.info; }catch(e){}
      const v=info&&info.vendor?info.vendor+' ':''; const d=info&&info.device?info.device:(info&&info.architecture?info.architecture:'GPU');
      done((v+d).trim()||'GPU');
    }).catch(()=>done('WebGPU unavailable'));
  }catch(e){ done('WebGPU unavailable'); }
}"""
new_gpu = """function webglRenderer(){
  try{
    const c=document.createElement('canvas');
    const gl=c.getContext('webgl')||c.getContext('experimental-webgl');
    if(!gl) return 'No GPU info available';
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const r=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    let s=(r||'GPU').toString();
    if(s.indexOf('SwiftShader')!==-1) return 'SwiftShader (software rendering)';
    if(s.indexOf('ANGLE (')===0) s=s.slice(7).replace(/\\)$/,'');
    return (s.length>80?s.slice(0,80)+'\\u2026':s)||'GPU';
  }catch(e){ return 'No GPU info available'; }
}
function loadGpuInfo(){
  if(gpuLoading) return; gpuLoading=true;
  const done=(txt)=>{ gpuInfo=txt; renderGpuCard(); };
  try{
    if(!navigator.gpu){ done(webglRenderer()); return; }
    navigator.gpu.requestAdapter().then(async ad=>{
      if(!ad){ done(webglRenderer()); return; }
      let info=null;
      try{ info=ad.requestAdapterInfo?await ad.requestAdapterInfo():ad.info; }catch(e){}
      const v=info&&info.vendor?info.vendor+' ':''; const d=info&&info.device?info.device:(info&&info.architecture?info.architecture:'GPU');
      done((v+d).trim()||'GPU');
    }).catch(()=>done(webglRenderer()));
  }catch(e){ done(webglRenderer()); }
}"""
patch('js/app.js', old_gpu, new_gpu)
print('repair 4 done')
