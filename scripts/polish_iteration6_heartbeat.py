#!/usr/bin/env python3
"""Iteration 6 (browser button fix): PROXY_SHIM heartbeat + fetch-keepalive beacon fallback.

Edits scripts/kv-worker.js only (the PROXY_SHIM one-liner):
 1. _blog: if navigator.sendBeacon is undefined or returns false, fall back to
    fetch(..., {method:'POST', keepalive:true}) — guarded, failures swallowed.
 2. After the unhandledrejection listener: beacon 'shim-loaded: <page URL>'
    (URL truncated to 200 chars) and beacon 'page-loaded' on the window load
    event (immediately if document.readyState is already 'complete').

Run from the repo root: python3 scripts/polish_iteration6_heartbeat.py
"""
import sys

PATH = 'scripts/kv-worker.js'
src = open(PATH, encoding='utf-8').read()

OLD_BLOG = (
    "try{var _blog=function(m){try{if(typeof navigator!=='undefined'&&navigator.sendBeacon)"
    "{navigator.sendBeacon('/api/os/proxy-log',JSON.stringify({m:String(m).slice(0,500)}));}}catch(e){}};"
)
NEW_BLOG = (
    "try{var _blog=function(m){try{var _b=JSON.stringify({m:String(m).slice(0,500)});var _ok=false;"
    "try{if(typeof navigator!=='undefined'&&navigator.sendBeacon){_ok=!!navigator.sendBeacon('/api/os/proxy-log',_b);}}catch(e){}"
    "if(!_ok){try{if(typeof fetch!=='undefined'){fetch('/api/os/proxy-log',{method:'POST',headers:{'content-type':'application/json'},body:_b,keepalive:true});}}catch(e){}}"
    "}catch(e){}};"
)

OLD_REJ = (
    "window.addEventListener('unhandledrejection',function(ev){try{var r=ev.reason;"
    "_blog('unhandled rejection: '+(r&&r.message?r.message:String(r)));}catch(e){}});"
)
HEARTBEAT = (
    "try{var _u='';try{_u=String(window.location&&window.location.href||'').slice(0,200);}catch(e){}"
    "_blog('shim-loaded: '+_u);}catch(e){}"
    "try{if(document.readyState==='complete'){_blog('page-loaded');}"
    "else{window.addEventListener('load',function(){try{_blog('page-loaded');}catch(e){}});}}catch(e){}"
)

for label, old, new in (('_blog', OLD_BLOG, NEW_BLOG), ('heartbeat anchor', OLD_REJ, OLD_REJ + HEARTBEAT)):
    n = src.count(old)
    assert n == 1, f'{label}: expected exactly 1 occurrence, found {n}'
    src = src.replace(old, new)
    print(f'replaced {label}')

open(PATH, 'w', encoding='utf-8').write(src)
print('wrote', PATH)
