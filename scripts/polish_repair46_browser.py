#!/usr/bin/env python3
"""Repair 46, Part 1 (client): never HEAD-check or proxy the site's own origin.

- Adds browserIsOwnOrigin(url): true when the URL's origin matches
  location.origin (falling back to the live origin in Node / tests).
- browserProxyURL returns the original URL unchanged for a same-origin
  target (defensive guard for the proxy-button path).
- browserFillPane frames a same-origin URL directly, before the HEAD check
  and the auto-proxy.
"""
import sys

PATH = 'js/app.js'
src = open(PATH, encoding='utf-8').read()

OLD_PROXY_URL = r'''function browserProxyURL(url){
  const origin=(typeof location!=='undefined' && location.origin)?location.origin:'https://ciago-os.anuj-7af.workers.dev';
  return origin+'/api/os/proxy?url='+encodeURIComponent(url);
}'''

NEW_PROXY_URL = r'''/* Repair 46: the site's own origin — SAMEORIGIN framing is allowed by
   definition, so our own pages are never HEAD-checked or proxied. The
   worker returns a 404 text/plain when it fetches its own URL, which used
   to trip the auto-proxy into a 415 ("only text/html is proxied"). */
function browserIsOwnOrigin(url){
  try{
    const origin=(typeof location!=='undefined' && location.origin)?location.origin:'https://ciago-os.anuj-7af.workers.dev';
    return new URL(url).origin===origin;
  }catch(e){ return false; }
}
function browserProxyURL(url){
  if(browserIsOwnOrigin(url)) return url; /* never proxy our own origin — frame it directly */
  const origin=(typeof location!=='undefined' && location.origin)?location.origin:'https://ciago-os.anuj-7af.workers.dev';
  return origin+'/api/os/proxy?url='+encodeURIComponent(url);
}'''

OLD_FILL = r'''  if(browserRealURL(url)!==url){ showFrame(); return; }'''

NEW_FILL = r'''  if(browserRealURL(url)!==url){ showFrame(); return; }
  /* Repair 46: our own origin frames directly — skip the HEAD check AND the
     auto-proxy. X-Frame-Options: SAMEORIGIN explicitly allows same-origin
     framing; that is exactly this case. */
  if(browserIsOwnOrigin(url)){ showFrame(); return; }'''

for name, old, new in [
    ('browserProxyURL/browserIsOwnOrigin', OLD_PROXY_URL, NEW_PROXY_URL),
    ('browserFillPane own-origin check', OLD_FILL, NEW_FILL),
]:
    n = src.count(old)
    assert n == 1, f'{name}: anchor found {n} times, expected 1'
    src = src.replace(old, new, 1)
    print(f'patched: {name}')

open(PATH, 'w', encoding='utf-8').write(src)
print('OK: js/app.js updated (Repair 46 Part 1 client)')
