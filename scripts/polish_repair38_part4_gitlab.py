#!/usr/bin/env python3
"""Repair 38 Part 4 — GitLab: add Osier + wexra projects and 5 GitLab MRs.

Osier (ciago-technologies-group/osier): Rust (Cargo.toml, crates/,
rust-toolchain.toml — inferred from the repo, not invented). NOTE: the
live GitLab API reports Osier visibility as PRIVATE, so it is added as
private with githubUrl null (portfolio rule: private repos are labelled
Private, no dead links) — the brief said public, but the API is the
current truth; flagging this for the parent to confirm.
wexra (ciago-technologies-group/wexra): public, Go. Its README gives a
clear one-line description, so it is added (tagline/description from
that README, stack Go + Kubernetes from the README).
The 5 real GitLab MRs (all state 'opened') are added to opensource.json
with their exact full titles (fetched via the GitLab API). The 5
throwaway test MRs in local-ci are NOT added. opened 11 -> 16.
Also updates the '8 projects' counts to 10 (help, README, COMMANDS,
Projects window title) and makes the Open Source 'All (N)' button
dynamic so it never goes stale again. openProject no longer prints a
'Follow the steps inside the demo below' line for projects with no demo.
"""
import json

# --- projects.json: Osier (id 9) + wexra (id 10) ---
PJ = 'data/projects.json'
projects = json.load(open(PJ, encoding='utf-8'))
assert len(projects) == 8, f'expected 8 projects, got {len(projects)}'
assert not any(p['slug'] in ('osier', 'wexra') for p in projects), 'osier/wexra already present'
osier = {
    'demoNote': 'No interactive demo — private repository, no public link.',
    'description': "An integrated, production-grade source control system plus code review tool for AI-agent-scale monorepos. Clean-room design from public descriptions of Anthropic's Scion and Antique.",
    'githubUrl': None,
    'id': 9,
    'liveUrl': None,
    'name': 'Osier',
    'slug': 'osier',
    'stack': ['Rust'],
    'tagline': 'Integrated source control + code review for AI-agent-scale monorepos',
    'tags': ['rust', 'devtools', 'ciago'],
    'visibility': 'private',
}
wexra = {
    'demoNote': 'No interactive demo — see the repository on GitLab.',
    'description': 'Wexra lets on-call teams prove a fix works on a replay of the exact incident that just failed — before they apply it to prod. Record a Kubernetes incident as a frozen snapshot, rewind and fork it with your team in one shared room, and get a PASS/FAIL verdict in a sandbox first.',
    'githubUrl': 'https://gitlab.com/ciago-technologies-group/wexra',
    'id': 10,
    'liveUrl': None,
    'name': 'wexra',
    'slug': 'wexra',
    'stack': ['Go', 'Kubernetes'],
    'tagline': 'Prove a fix works on a replay of the exact incident — before you apply it to prod',
    'tags': ['go', 'kubernetes', 'sre', 'ciago'],
    'visibility': 'public',
}
projects.extend([osier, wexra])
with open(PJ, 'w', encoding='utf-8') as f:
    f.write(json.dumps(projects, separators=(',', ':'), sort_keys=True))
print('projects.json: 8 -> 10 (Osier, wexra)')

# --- opensource.json: 5 GitLab MRs, opened 11 -> 16 ---
OJ = 'data/opensource.json'
o = json.load(open(OJ, encoding='utf-8'))
assert o['opened'] == 11 and len(o['prs']) == 11, 'opensource baseline changed'
mrs = [
    {'number': 9714, 'repo': 'gitlab-org/gitaly', 'status': 'Open',
     'title': 'praefect: Delete pending transaction on a detached context',
     'url': 'https://gitlab.com/gitlab-org/gitaly/-/merge_requests/9714'},
    {'number': 8098, 'repo': 'gitlab-org/gitlab-runner', 'status': 'Open',
     'title': 'fix: Reset runner health map under its lock',
     'url': 'https://gitlab.com/gitlab-org/gitlab-runner/-/merge_requests/8098'},
    {'number': 9712, 'repo': 'gitlab-org/gitaly', 'status': 'Open',
     'title': 'glsql: Escape backslashes when building the Praefect DSN',
     'url': 'https://gitlab.com/gitlab-org/gitaly/-/merge_requests/9712'},
    {'number': 9675, 'repo': 'gitlab-org/gitaly', 'status': 'Open',
     'title': 'archive: Skip files that vanish during a TarBuilder walk',
     'url': 'https://gitlab.com/gitlab-org/gitaly/-/merge_requests/9675'},
    {'number': 4616, 'repo': 'gitlab-org/cli', 'status': 'Open',
     'title': 'feat(repo): support numeric project IDs in repo override',
     'url': 'https://gitlab.com/gitlab-org/cli/-/merge_requests/4616'},
]
assert not any(p['url'].startswith('https://gitlab.com/') for p in o['prs']), 'GitLab MRs already present'
o['prs'].extend(mrs)
o['opened'] = 16
o['summary'] = '16 pull/merge requests opened (11 GitHub + 5 GitLab), 1 merged — working toward 100 merged PRs in repos I don\'t own.'
with open(OJ, 'w', encoding='utf-8') as f:
    f.write(json.dumps(o, separators=(',', ':'), sort_keys=True))
print('opensource.json: opened 11 -> 16, +5 GitLab MRs')

# --- js/app.js: counts + All(N) + no-demo how-to-play guard ---
P = 'js/app.js'
s = open(P, encoding='utf-8').read()
n = s.count('lists all 8 projects')
assert n == 3, f'expected 3 "lists all 8 projects", got {n}'
s = s.replace('lists all 8 projects', 'lists all 10 projects')
old_title = "openWindow('projects','Projects — 8 + Open Source', '')"
new_title = "openWindow('projects','Projects — 10 + Open Source', '')"
assert s.count(old_title) == 1, 'Projects window title not found/unique'
s = s.replace(old_title, new_title)
old_all = '<button class="btn small" data-f="all">All (11)</button>'
new_all = '<button class="btn small" data-f="all">All (\'+o.prs.length+\')</button>'
assert s.count(old_all) == 1, 'All (11) button not found/unique'
s = s.replace(old_all, new_all)
old_how = """'</p><p class="muted">'+esc(howToPlay[slug]||'How to play: Follow the steps inside the demo below — pick, click, run.')+'</p><div id="demo-'"""
new_how = """'</p>'+(p.demo?'<p class="muted">'+esc(howToPlay[slug]||'How to play: Follow the steps inside the demo below — pick, click, run.')+'</p>':'')+'<div id="demo-'"""
assert s.count(old_how) == 1, 'how-to-play line not found/unique'
s = s.replace(old_how, new_how)
open(P, 'w', encoding='utf-8').write(s)
print('js/app.js: counts 8->10, All(N) dynamic, how-to-play guarded for no-demo projects')
