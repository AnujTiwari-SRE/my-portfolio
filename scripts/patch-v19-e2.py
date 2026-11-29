#!/usr/bin/env python3
"""v19 E2 patch: worker backend — 7 new /api/os/* capabilities.
pkg (GitHub-backed dnf), ai (Workers AI / API key / local engine),
sec (header+TLS auditor), journal (ring buffer), snapshot (shareable
workspace), feed (changelog + health, lazy SWR) + scheduled() export.
Web-standard APIs only, KV-or-memory fallbacks, no binding changes.
"""
import re

w = open('scripts/kv-worker.js').read()

NEW = r'''
/* ---------- v19: journal ring buffer (max 50, KV or memory) ---------- */
async function logEvent(env, event, detail, req) {
  try {
    const arr = await kvJson(env, "os:journal:v1", []);
    arr.unshift({ t: Date.now(), colo: (req && req.cf && req.cf.colo) || null, event: String(event || "").slice(0, 60), detail: String(detail || "").slice(0, 200) });
    await kvPut(env, "os:journal:v1", JSON.stringify(arr.slice(0, 50)));
  } catch (e) {}
}
async function kvPutTtl(env, key, val, ttlSec) {
  try { if (env.ASSETS) { await env.ASSETS.put(key, val, { expirationTtl: ttlSec }); return; } } catch (e) {}
  MEM.kv[key] = val;
}

/* ---------- v19 Feature 1: dnf package manager backed by GitHub ---------- */
const PKG_SOURCES = ["AnujTiwari-Student", "Ciago-Technologies", "ciago-labs"];
const PKG_FALLBACK = [
  { name: "linux-perf-doctor", owner: "AnujTiwari-Student", lang: "Python", desc: "Read-only Linux performance diagnostics via /proc, /sys, PSI and cgroups", stars: 0, updated: null, url: "https://github.com/AnujTiwari-Student/linux-perf-doctor" },
  { name: "local-ci", owner: "Ciago-Technologies", lang: "Go", desc: "Run your CI pipeline locally with the same environment as the cloud", stars: 0, updated: null, url: "https://github.com/Ciago-Technologies/local-ci" },
  { name: "elitesand", owner: "Ciago-Technologies", lang: "Rust", desc: "SLAE — actor-oriented Rust storage engine", stars: 0, updated: null, url: "https://github.com/Ciago-Technologies/elitesand" },
  { name: "covestack-cloud", owner: "Ciago-Technologies", lang: "TypeScript", desc: "CoveStack local-first control plane (experimental)", stars: 0, updated: null, url: "https://github.com/Ciago-Technologies/covestack-cloud" },
  { name: "skills", owner: "ciago-labs", lang: "Markdown", desc: "Agent skills: pg-query-surgeon, docker-forensics, local-vram-tuner, stack-architect, linux-perf-doctor", stars: 0, updated: null, url: "https://github.com/ciago-labs/skills" },
  { name: "Shopping-App", owner: "AnujTiwari-Student", lang: "JavaScript", desc: "Self-made shopping app UI in ReactJS, Styled Components and Framer Motion", stars: 0, updated: null, url: "https://github.com/AnujTiwari-Student/Shopping-App" },
  { name: "contribution-city", owner: "AnujTiwari-Student", lang: "JavaScript", desc: "GitHub contributions rendered as a 3D city — one building per day", stars: 0, updated: null, url: "https://github.com/AnujTiwari-Student/contribution-city" },
];
async function ghRepos(owner) {
  try {
    const r = await fetch("https://api.github.com/users/" + owner + "/repos?per_page=100&sort=updated", { headers: { "user-agent": "ciago-os", "accept": "application/vnd.github+json" }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) return [];
    const d = await r.json();
    if (!Array.isArray(d)) return [];
    return d.filter(x => !x.fork).map(x => ({ name: x.name, owner, lang: x.language || "—", desc: x.description || "", stars: x.stargazers_count || 0, updated: x.updated_at || null, url: x.html_url }));
  } catch (e) { return []; }
}
async function handlePkg(req, env, url) {
  const cache = (typeof caches !== "undefined" && caches.default) ? caches.default : null;
  if (cache) { try { const hit = await cache.match(req); if (hit) return hit; } catch (e) {} }
  const q = (url.searchParams.get("q") || "").toLowerCase();
  const repo = url.searchParams.get("repo") || "";
  let repos = [];
  for (const owner of PKG_SOURCES) { const rs = await ghRepos(owner); repos = repos.concat(rs); }
  let source = "github";
  if (!repos.length) { repos = PKG_FALLBACK.slice(); source = "fallback"; }
  if (repo) repos = repos.filter(x => x.name.toLowerCase() === repo.toLowerCase());
  else if (q) repos = repos.filter(x => (x.name + " " + (x.desc || "") + " " + (x.lang || "")).toLowerCase().includes(q));
  repos.sort((a, b) => (b.stars || 0) - (a.stars || 0));
  const body = JSON.stringify({ ok: true, source, count: repos.length, repos: repos.slice(0, 50) });
  const res = new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=900" } });
  if (cache) { try { await cache.put(req, res.clone()); } catch (e) {} }
  return res;
}

/* ---------- v19 Feature 2: Edge AI Shell Copilot ---------- */
const AI_KB = {
  name: "Anuj Kumar Tiwari", role: "Software Engineer", location: "Bangalore, India", email: "atpay2901@gmail.com",
  projects: [
    ["campus-meet", "Free social discovery for students and professionals in Bengaluru (18+). Private repo, live site."],
    ["linux-perf-doctor", "Read-only Linux performance diagnostics via /proc, /sys, PSI and cgroups."],
    ["local-ci", "Run CI locally with the same environment as the cloud. Go."],
    ["elitesand", "SLAE — actor-oriented Rust storage engine."],
    ["covestack-cloud", "CoveStack local-first control plane (experimental)."],
    ["skills", "Agent skills: pg-query-surgeon, docker-forensics, local-vram-tuner, stack-architect."],
    ["Shopping-App", "React shopping app UI with Styled Components and Framer Motion."],
    ["contribution-city", "GitHub contributions rendered as a 3D city — one building per day."],
  ],
  skills: "Rust, Go, TypeScript, JavaScript, React, Node.js, Linux, Kubernetes, PostgreSQL, MongoDB, Redis",
  experience: "Reliance Jio (Mar–Jul 2026): WebSocket dashboard for 1,200 users, -30% query time. Microtex (Sep 2025–Feb 2026): e-commerce +25% checkout, credential platform for 3,000 users. Synapsesphere (Sep–Dec 2024): React Native app, 5,000 installs in 30 days.",
  scheduler: "Hybrid local+cloud scheduler: fills cheap local compute first, splits splittable jobs, bursts only overflow to cloud. Verified: $4.40 hybrid vs $7.20 all-cloud (38.9% saving) on 16 local cores, 4 jobs, 44 cores.",
  cncp: "Ciago CNCP — 'any device becomes any computer': Cloud OS + hybrid execution + IaaS/PaaS. Phase 0 MVP: one Windows user, one cloud GPU workspace, Blender viewport-only.",
  contact: "Email atpay2901@gmail.com (alt anujavengers@gmail.com), phone +91 9936151465, LinkedIn anuj-kumar-tiwari-770a84238, company https://ciagotech.com.",
};
const AI_SYS = "You are Copilot, the helpful shell assistant inside Ciago OS, the portfolio desktop of Anuj Kumar Tiwari, Software Engineer in Bangalore, India. " +
  "Projects: " + AI_KB.projects.map(p => p[0] + " — " + p[1]).join(" ") + " Skills: " + AI_KB.skills + " Experience: " + AI_KB.experience + " " +
  "Scheduler: " + AI_KB.scheduler + " CNCP: " + AI_KB.cncp + " Contact: " + AI_KB.contact + " " +
  "Answer briefly, in plain text, grounded only in these facts. If asked about a terminal command, explain what it does in Ciago OS.";
const CMD_DOCS = {
  help: "Lists every terminal command. Usage: help",
  ls: "Lists files in the current directory. Flags: -la shows hidden files with permissions. Usage: ls [-la] [dir]",
  cd: "Changes directory. Usage: cd <dir> — try cd ~/Desktop, cd ~/experience, cd ~/skills, cd ..",
  cat: "Prints a file. Usage: cat <file> — try cat resume.md, cat /var/log/guestbook.log, cat /var/log/changelog.log",
  tree: "Shows the home directory as a tree, including the Desktop folder.",
  open: "Opens an app or project window. Usage: open <id|name> — try open 2 (linux-perf-doctor) or open calculator",
  projects: "Lists all 8 portfolio projects with their demo notes.",
  experience: "Shows work experience: Jio, Microtex, Synapsesphere.",
  skills: "Lists technical skills and the stack.",
  education: "Shows education: Diploma, B.Tech, CDAC ITISS.",
  contact: "Shows contact details and opens the Contact window.",
  resume: "Opens the resume PDF.",
  scheduler: "Opens the Scheduler Playground — the verified hybrid scheduler ($4.40 vs $7.20).",
  "git log": "Shows the career timeline as a git log.",
  sudo: "Runs a command as root (demo). 'sudo su' switches to the red root prompt; 'exit' returns.",
  nmap: "Port scan. 'nmap localhost' is a simulated scan (no real packets). 'nmap <public-host>' checks real HTTP(S) reachability and latency.",
  dig: "Real DNS lookup over Cloudflare DoH. Usage: dig <domain>",
  nslookup: "Same as dig. Usage: nslookup <domain>",
  curl: "curl ifconfig.me prints your edge IP. curl -I <url> returns real status and headers.",
  dnf: "Package manager backed by GitHub. dnf list, dnf search <keyword>, dnf info <repo>, dnf install <repo> (creates a Desktop shortcut).",
  ask: "Ask Copilot anything about this portfolio. Usage: ask \"what projects use Rust?\"",
  explain: "Explains a terminal command. Usage: explain \"dnf install\"",
  secaudit: "Audits a site's security headers and TLS into a grade A+..F. Usage: secaudit <domain>",
  "ssh-keygen": "Generates a real Ed25519/ECDSA keypair with Web Crypto and writes ~/.ssh/id_ed25519(.pub) into your VFS. Usage: ssh-keygen -t ed25519",
  jwt: "Decodes a JWT (header + payload, checks exp/iat). Never verifies signatures — decode only. Usage: jwt decode <token>",
  sha256sum: "Computes a real SHA-256 hex digest of a VFS file or text. Usage: sha256sum <file|string>",
  journalctl: "Shows the edge event journal. Flags: -n <count>, -r (newest first). dmesg shows the boot log.",
  session: "session share — saves this desktop layout and prints a shareable /s/<id> link.",
  fastfetch: "Shows live edge telemetry (colo, ASN, TLS, protocol, GitHub) next to the logo.",
  neofetch: "Same as fastfetch.",
  who: "Lists active anonymous sessions on this edge (pts/0, pts/1, colo, idle).",
  wall: "Broadcasts a message to every visitor as a desktop toast. Usage: wall \"hello\"",
  sendmail: "Queues mail through the edge mail daemon. Usage: sendmail <to> \"<subject>\" \"<message>\" — prints a Postfix 250 receipt.",
  mail: "Opens the Contact window (same mail daemon).",
  touch: "Creates an empty file on the Desktop. Usage: touch ~/Desktop/note.txt",
  mkdir: "Creates a folder on the Desktop. Usage: mkdir ~/Desktop/lab",
  rm: "Deletes a file or folder from the Desktop. Usage: rm ~/Desktop/note.txt",
  echo: "Prints text. echo \"msg\" >> /var/log/guestbook.log signs the guestbook.",
  systemctl: "Shows edge service status: systemctl status",
  matrix: "Starts the Matrix rain demo in the terminal.",
  hack: "Enters Hacker Mode challenges (3 flags to find).",
  defend: "Starts the defend mini-game (block the attacker IP).",
  clear: "Clears the terminal screen.",
  date: "Prints the current date and time (IST).",
};
function localAi(prompt, mode) {
  const q = prompt.toLowerCase();
  if (mode === "explain") {
    const word = q.replace(/["']/g, "").trim().split(/\s+/).pop();
    for (const k of Object.keys(CMD_DOCS)) { if (word === k || q.includes(k)) return CMD_DOCS[k]; }
    return "No doc for '" + word + "'. Try: explain \"dnf install\", explain \"secaudit\", explain \"ssh-keygen\" — or type help for the full list.";
  }
  if (/project|built|work.*(made|done)|portfolio/.test(q)) return "Anuj's projects:\n" + AI_KB.projects.map(p => "• " + p[0] + " — " + p[1]).join("\n") + "\nOpen one with: open <name> — or dnf install <name> to add it to the Desktop.";
  if (/experience|job|career|work history|jio|microtex|synapse/.test(q)) return AI_KB.experience;
  if (/skill|stack|tech|language/.test(q)) return "Skills: " + AI_KB.skills;
  if (/contact|email|hire|phone|linkedin/.test(q)) return AI_KB.contact;
  if (/scheduler|hybrid|local.*cloud|burst/.test(q)) return AI_KB.scheduler;
  if (/cncp|ciago.*(cloud|os)|any device/.test(q)) return AI_KB.cncp;
  if (/github|open source|contribut|pull request/.test(q)) return "Open source: 11 PRs opened, 1 merged (#9595 opentelemetry-go), goal 100 merged. Repos live under AnujTiwari-Student, Ciago-Technologies and ciago-labs — try: dnf list";
  if (/who are you|about|yourself|introduce/.test(q)) return "I am Copilot inside Ciago OS — the portfolio desktop of Anuj Kumar Tiwari, Software Engineer in Bangalore and Founder of Ciago Technologies (2026–). Ask me about projects, experience, skills, or type help for terminal commands.";
  if (/dnf|install|package/.test(q)) return CMD_DOCS.dnf;
  if (/secur|audit|header|tls/.test(q)) return CMD_DOCS.secaudit;
  if (/ssh|key|jwt|sha256|crypto/.test(q)) return "Crypto tools here are real Web Crypto: ssh-keygen -t ed25519 (writes ~/.ssh/id_ed25519), jwt decode <token>, sha256sum <file|string>. Try: explain \"ssh-keygen\"";
  if (/journal|log/.test(q)) return CMD_DOCS.journalctl;
  if (/share|snapshot|session/.test(q)) return CMD_DOCS.session;
  if (/hello|hi|hey/.test(q)) return "Hello! Ask me about Anuj's projects, experience, skills, the hybrid scheduler, or how to use a terminal command — e.g. ask \"what projects use Rust?\"";
  return "I can answer about Anuj's projects, experience, skills, the hybrid scheduler and CNCP — or explain any terminal command. Try: ask \"what projects use Rust?\" or explain \"dnf install\"";
}
async function handleAi(req, env) {
  if (req.method !== "POST") return jres({ error: "method not allowed" }, 405);
  const ip = clientIp(req);
  if (rateLimited(ip, "ai", 5, 60 * 1000)) return jres({ error: "rate limited — try again in a minute" }, 429);
  let body = {}; try { body = await req.json(); } catch (e) {}
  const prompt = cleanText(body.prompt || "", 300);
  const mode = String(body.mode || "ask");
  if (!prompt) return jres({ error: "empty prompt (max 300 chars)" }, 400);
  if (env.AI) {
    try {
      const r = await env.AI.run("@cf/meta/llama-3-8b-instruct", { messages: [{ role: "system", content: AI_SYS }, { role: "user", content: prompt }] });
      const text = (r && (r.response || r.result)) || "";
      if (text) return jres({ ok: true, source: "workers-ai", answer: String(text).slice(0, 2000) });
    } catch (e) {}
  }
  if (env.AI_API_KEY && env.AI_API_URL) {
    try {
      const r = await fetch(env.AI_API_URL, { method: "POST", headers: { "content-type": "application/json", "authorization": "Bearer " + env.AI_API_KEY }, body: JSON.stringify({ model: env.AI_MODEL || "gpt-4o-mini", messages: [{ role: "system", content: AI_SYS }, { role: "user", content: prompt }] }), signal: AbortSignal.timeout(8000) });
      if (r.ok) { const d = await r.json(); const text = d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content; if (text) return jres({ ok: true, source: "api", answer: String(text).slice(0, 2000) }); }
    } catch (e) {}
  }
  return jres({ ok: true, source: "local", answer: localAi(prompt, mode) });
}

/* ---------- v19 Feature 3: Security header & TLS auditor ---------- */
const SEC_CHECKS = [
  ["strict-transport-security", 25, "HSTS", "Add: Strict-Transport-Security: max-age=31536000; includeSubDomains"],
  ["content-security-policy", 25, "CSP", "Add: Content-Security-Policy: default-src 'self'"],
  ["x-frame-options", 15, "X-Frame-Options", "Add: X-Frame-Options: DENY (or SAMEORIGIN)"],
  ["x-content-type-options", 10, "X-Content-Type-Options", "Add: X-Content-Type-Options: nosniff"],
  ["referrer-policy", 10, "Referrer-Policy", "Add: Referrer-Policy: no-referrer-when-downgrade"],
  ["permissions-policy", 15, "Permissions-Policy", "Add: Permissions-Policy: camera=(), microphone=(), geolocation=()"],
];
async function handleSec(req, env) {
  if (req.method !== "POST") return jres({ error: "method not allowed" }, 405);
  const ip = clientIp(req);
  if (rateLimited(ip, "sec", 5, 60 * 1000)) return jres({ error: "rate limited — try again in a minute" }, 429);
  let body = {}; try { body = await req.json(); } catch (e) {}
  const target = cleanText(body.target || "", 253);
  if (!target) return jres({ error: "no target given" }, 400);
  let url;
  try { url = new URL(/^https?:\/\//.test(target) ? target : "https://" + target); } catch (e) { return jres({ error: "bad URL" }, 400); }
  if (url.protocol !== "http:" && url.protocol !== "https:") return jres({ error: "only http(s) allowed" }, 403);
  if (url.username || url.password) return jres({ error: "credentials in URL are not allowed" }, 403);
  const res = await resolvePublic(url.hostname);
  if (!res.ok) return jres({ error: "secaudit: " + res.reason }, 403);
  const t0 = Date.now();
  let r = null;
  try { r = await fetch(url.toString(), { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(4000) }); } catch (e) {}
  if (!r || r.status === 405 || r.status === 501) { try { r = await fetch(url.toString(), { method: "GET", redirect: "follow", signal: AbortSignal.timeout(4000) }); } catch (e) {} }
  if (!r) return jres({ error: "secaudit: target did not respond" }, 502);
  const ms = Date.now() - t0;
  const checks = SEC_CHECKS.map(([h, w, label, hint]) => {
    const v = r.headers.get(h);
    return { header: h, label, weight: w, present: !!v, value: v ? String(v).slice(0, 160) : null, status: v ? "pass" : "missing", hint: v ? null : hint };
  });
  const score = checks.reduce((a, c) => a + (c.present ? c.weight : 0), 0);
  const grade = score >= 90 ? "A+" : score >= 80 ? "A" : score >= 70 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
  await logEvent(env, "secaudit", url.hostname + " -> " + grade + " (" + score + "/100)", req);
  return jres({ ok: true, target: url.hostname, url: r.url || url.toString(), status: r.status, ms, server: r.headers.get("server"), score, grade, checks });
}

/* ---------- v19 Feature 5: journal (edge event stream) ---------- */
async function handleJournal(req, env) {
  if (req.method === "GET") {
    let arr = await kvJson(env, "os:journal:v1", []);
    if (!arr.length) {
      arr = [{ t: Date.now(), colo: (req.cf && req.cf.colo) || null, event: "boot", detail: "Ciago Edge Desktop reached target" }];
      await kvPut(env, "os:journal:v1", JSON.stringify(arr));
    }
    return jres({ ok: true, entries: arr.slice(0, 50) });
  }
  if (req.method === "POST") {
    const ip = clientIp(req);
    if (rateLimited(ip, "journal", 10, 60 * 1000)) return jres({ error: "rate limited" }, 429);
    let body = {}; try { body = await req.json(); } catch (e) {}
    const event = cleanText(body.event || "", 60);
    const detail = cleanText(body.detail || "", 200);
    if (!event) return jres({ error: "no event given" }, 400);
    await logEvent(env, event, detail, req);
    return jres({ ok: true });
  }
  return jres({ error: "method not allowed" }, 405);
}

/* ---------- v19 Feature 6: shareable desktop snapshots ---------- */
async function handleSnapshot(req, env) {
  if (req.method === "POST") {
    const ip = clientIp(req);
    if (rateLimited(ip, "snapshot", 5, 60 * 1000)) return jres({ error: "rate limited" }, 429);
    let body = {}; try { body = await req.json(); } catch (e) {}
    const state = body.state;
    if (!state || typeof state !== "object") return jres({ error: "no state given" }, 400);
    const raw = JSON.stringify(state);
    if (raw.length > 65536) return jres({ error: "snapshot too large (max 64KB)" }, 413);
    if (!env.ASSETS) return jres({ ok: false, error: "no-kv" });
    const id = Array.from(crypto.getRandomValues(new Uint8Array(6))).map(b => "0123456789abcdefghjkmnpqrstuvwxyz"[b % 32]).join("");
    await kvPutTtl(env, "os:snap:" + id, raw, 7 * 24 * 3600);
    await logEvent(env, "snapshot", "shared workspace /s/" + id, req);
    return jres({ ok: true, id, url: "/s/" + id });
  }
  if (req.method === "GET") {
    const id = cleanText(new URL(req.url).searchParams.get("id") || "", 16);
    if (!id) return jres({ error: "no id given" }, 400);
    const raw = await kvGet(env, "os:snap:" + id);
    if (!raw) return jres({ error: "snapshot not found or expired" }, 404);
    try { return jres({ ok: true, id, state: JSON.parse(raw) }); } catch (e) { return jres({ error: "snapshot corrupt" }, 500); }
  }
  return jres({ error: "method not allowed" }, 405);
}

/* ---------- v19 Feature 7: changelog & health feed (lazy SWR) ---------- */
const FEED_REPOS = [["Ciago-Technologies", "local-ci"], ["Ciago-Technologies", "covestack-cloud"], ["ciago-labs", "skills"], ["Ciago-Technologies", "elitesand"]];
async function refreshFeed(env) {
  const commits = [];
  for (const [owner, repo] of FEED_REPOS) {
    try {
      const r = await fetch("https://api.github.com/repos/" + owner + "/" + repo + "/commits?per_page=2", { headers: { "user-agent": "ciago-os", "accept": "application/vnd.github+json" }, signal: AbortSignal.timeout(3500) });
      if (!r.ok) continue;
      const d = await r.json();
      if (!Array.isArray(d)) continue;
      d.forEach(c => commits.push({ repo: owner + "/" + repo, msg: ((c.commit && c.commit.message) || "").split("\n")[0].slice(0, 120), date: (c.commit && c.commit.author && c.commit.author.date) || null, url: c.html_url || null }));
    } catch (e) {}
  }
  commits.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  const health = await checkHealth(env);
  const feed = { t: Date.now(), commits: commits.slice(0, 8), health: health.services };
  await kvPut(env, "os:feed:v1", JSON.stringify(feed));
  return feed;
}
async function handleFeed(req, env, ctx) {
  const cached = await kvJson(env, "os:feed:v1", null);
  const fresh = cached && (Date.now() - cached.t < 15 * 60 * 1000);
  if (fresh) return jres({ ok: true, cached: true, stale: false, updated: cached.t, commits: cached.commits, health: cached.health });
  if (ctx && ctx.waitUntil) { try { ctx.waitUntil(refreshFeed(env)); } catch (e) {} }
  else { refreshFeed(env).catch(() => {}); }
  if (cached) return jres({ ok: true, cached: true, stale: true, refreshing: true, updated: cached.t, commits: cached.commits, health: cached.health });
  const feed = await refreshFeed(env);
  return jres({ ok: true, cached: false, stale: false, updated: feed.t, commits: feed.commits, health: feed.health });
}

'''

# insert the new handlers before handleApiOs
anchor = 'async function handleApiOs(req, env, url) {'
assert anchor in w, 'handleApiOs anchor not found'
w = w.replace(anchor, NEW + anchor, 1)

# extend the route chain (handleFeed needs ctx)
old = '  if (p === "/api/os/ip") return handleIp();'
assert old in w, 'ip route not found'
w = w.replace(old, old + '\n  if (p === "/api/os/pkg") return handlePkg(req, env, url);\n  if (p === "/api/os/ai") return handleAi(req, env);\n  if (p === "/api/os/sec") return handleSec(req, env);\n  if (p === "/api/os/journal") return handleJournal(req, env);\n  if (p === "/api/os/snapshot") return handleSnapshot(req, env);\n  if (p === "/api/os/feed") return handleFeed(req, env, ctx);', 1)

# thread ctx through handleApiOs and fetch
old = 'async function handleApiOs(req, env, url) {'
w = w.replace(old, 'async function handleApiOs(req, env, url, ctx) {', 1)
old = '  async fetch(req, env) {\n    const url = new URL(req.url);\n    if (url.pathname.startsWith("/api/os/")) {\n      try { return await handleApiOs(req, env, url); }'
assert old in w, 'fetch handler not found'
w = w.replace(old, '  async fetch(req, env, ctx) {\n    const url = new URL(req.url);\n    if (url.pathname.startsWith("/api/os/")) {\n      try { return await handleApiOs(req, env, url, ctx); }', 1)

# log mail queue ids into the journal
old = '  await kvPut(env, "os:mail:queue:v1", JSON.stringify(queue.slice(0, 50)));\n  return jres({ ok: true, id, queued: true, message: "250 2.0.0 Ok: queued as " + id });'
assert old in w, 'mail queue put not found'
w = w.replace(old, '  await kvPut(env, "os:mail:queue:v1", JSON.stringify(queue.slice(0, 50)));\n  await logEvent(env, "mail", "queued " + id + " -> " + to, req);\n  return jres({ ok: true, id, queued: true, message: "250 2.0.0 Ok: queued as " + id });', 1)

# scheduled() export alongside the default export (non-breaking; fires only if a cron trigger is configured)
old = 'export default {'
assert old in w, 'default export not found'
w = w.replace(old, 'export async function scheduled(event, env, ctx) { ctx.waitUntil(refreshFeed(env)); }\n\nexport default {', 1)

open('scripts/kv-worker.js', 'w').write(w)
print('E2 DONE')
