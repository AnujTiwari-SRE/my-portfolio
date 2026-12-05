#!/usr/bin/env python3
"""Repair 46, Part 1 (worker): handleProxy must never fetch the worker's own
origin. The site's own pages load directly — no proxy needed (a self-fetch
returns 404 text/plain, which used to surface as a 415). Returns the readable
HTML error page (403) instead of fetching.
"""
PATH = 'scripts/kv-worker.js'
src = open(PATH, encoding='utf-8').read()

OLD = r'''  if (pageUrl.username || pageUrl.password) return jres({ error: "credentials in URL are not allowed" }, 403);'''

NEW = r'''  if (pageUrl.username || pageUrl.password) return jres({ error: "credentials in URL are not allowed" }, 403);
  /* Repair 46: never fetch the worker's own origin — the site's own pages
     load directly, no proxy needed (a self-fetch returns 404 text/plain,
     which used to surface as a 415). */
  if (pageUrl.hostname === url.hostname) return proxyErrPage("proxy: the site's own pages load directly — no proxy needed", pageUrl, 403);'''

n = src.count(OLD)
assert n == 1, f'worker own-origin anchor found {n} times, expected 1'
src = src.replace(OLD, NEW, 1)
open(PATH, 'w', encoding='utf-8').write(src)
print('OK: scripts/kv-worker.js updated (Repair 46 Part 1 worker)')
