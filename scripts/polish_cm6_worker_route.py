#!/usr/bin/env python3
"""Fix the /api/proxy route registration (CodeMirror 6 rebuild, Part 2).

The route was registered inside handleWall(), which only runs for
/api/os/wall — a request to /api/proxy would fall through to the static
file branch and return the SPA fallback instead of handleApiProxy.
Move the registration into the fetch handler, before the /api/os/ branch,
and remove the misplaced block from handleWall.
Idempotent: re-running SKIPs both steps.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WK = ROOT / 'scripts' / 'kv-worker.js'

s = WK.read_text()

BLOCK = """    if (url.pathname === "/api/proxy") {
      try { return await handleApiProxy(req, env, url); }
      catch (e) { return jres({ error: "edge error: " + (e && e.message ? e.message : "unknown") }, 500); }
    }
"""

# Step 1: remove the block from handleWall (if present there).
wall_start = s.index('async function handleWall(req, env) {')
wall_end = s.index('\nasync function ', wall_start + 1)
wall_span = s[wall_start:wall_end]
if BLOCK in wall_span:
    s = s[:wall_start] + wall_span.replace(BLOCK, '', 1) + s[wall_end:]
    print('REMOVED misplaced /api/proxy block from handleWall')
else:
    print('SKIP no /api/proxy block in handleWall')

# Step 2: register the route in the fetch handler, before the /api/os/ branch.
fetch_start = s.index('async fetch(req, env, ctx) {')
fetch_span = s[fetch_start:]
if BLOCK in fetch_span:
    print('SKIP route already registered in the fetch handler')
else:
    anchor = """    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/os/")) {"""
    if anchor not in fetch_span:
        print('FAIL fetch anchor not found')
        sys.exit(1)
    route = """    const url = new URL(req.url);
""" + BLOCK + """    if (url.pathname.startsWith("/api/os/")) {"""
    s = s.replace(anchor, route, 1)
    print('OK route registered in the fetch handler before the /api/os/ branch')

WK.write_text(s)
print('DONE polish_cm6_worker_route')
