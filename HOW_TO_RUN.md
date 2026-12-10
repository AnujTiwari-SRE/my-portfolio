# HOW_TO_RUN.md — Ciago OS portfolio

Runbook for the real stack, as it is today (verified 2026-12-10, Step 7:
unit tests 812/812 on Node 24 and Node 20; live site hashes identical to
local HEAD `cc24d03` and GitHub main `8a389fce`). Every command below was
either run during that verification or is part of the proven deploy workflow
recorded in the repo's own history. Do not improvise a different deploy path.

## Prereqs

- **Node ≥ 20.** The pipeline runs Node 20. Local: Node 24.22.1 (`node`)
  and Node 20.19.0 at `~/workspace/tools/node20/bin/node`. Always run the
  tests on **both** — Node 20 cancels subtests when the parent callback
  returns, Node 24 does not, and the pipeline will catch what Node 24 hides.
- **Python 3** (3.12.3 here) — for the KV bulk builder and the mirror/push
  helper scripts.
- **GitHub CLI (`gh`)** authenticated as `AnujTiwari-SRE`. Never push to
  `AnujTiwari-Student` (that account 404s).
- **Wrangler** (for local dev only) at
  `~/workspace/tools/browser-test/node_modules/.bin/wrangler` (4.171.0).
  Never use it to deploy.
- **Headless Chromium** for layout checks at
  `~/workspace/tools/ms-playwright/chromium-1255/chrome-linux64/chrome`.

## Repo layout

| Path | What it is |
|---|---|
| `index.html` | The whole OS shell (single page). |
| `css/styles.css` | All styles, plain CSS. No Tailwind. |
| `js/app.js` | All app logic, plain JS. No build step. |
| `scripts/kv-worker.js` | The Cloudflare Worker: serves files from KV and all `/api/*` routes. |
| `data/*.json` | All content (profile, projects, skills, …). Edit a file + redeploy to go live. |
| `tests/test.js` | Unit tests (`node --test`). |
| `public/` | Static files served at `/` (icons, assets, photos, vendor bundles, `Anuj_Resume.pdf`). |
| `.github/workflows/deploy.yml` | The ONLY deploy path (GitHub Actions). |
| `scripts/make_kv_bulk.py` | Builds the KV upload set. Its `collect()` is an explicit allowlist — a new directory under `public/` needs a line there or it silently never deploys. |
| `~/workspace/push_to_github.py` | Push helper (uploads ~488 blobs; takes 5–13 min). |
| `~/workspace/gitlab_mirror_sync.py`, `~/workspace/bitbucket_mirror_sync.py` | Mirror syncs. Both carry a `BASE_COMMIT` that must equal the last commit the mirrors actually hold (currently `cc24d03`). |

## Local preview

### Preferred: the local dev server (Worker + local KV)

```bash
scripts/local_dev.sh
# serves http://127.0.0.1:8787/ — Wrangler local mode, local KV only.
# It NEVER touches the remote KV or the live site.
```

Startup is slow (~70 s: it rebuilds the KV snapshot, then boots Wrangler).
Wait for `curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8787/`
to return `200` before checking anything.

**Stale-snapshot trap (has bitten this project repeatedly):** the server loads
a KV snapshot built at startup. After changing repo files, restart it or it
serves stale CSS/JS. Always curl-check that the served file contains your
change before running a browser check, e.g.:

```bash
curl -s http://127.0.0.1:8787/js/app.js | grep -c "your-change-marker"
```

**Port-8787 recovery:** if the server hangs (listens but returns 0 bytes),
kill the stale processes by exact PID, clear the port, verify clean, restart:

```bash
ps aux | grep -E "local_dev|wrangler|workerd" | grep -v grep
kill <pids>            # exact PIDs from the line above
fuser -k 8787/tcp
ss -ltn | grep 8787    # expect nothing
scripts/local_dev.sh
```

Never use a `pkill -f` pattern containing text that also appears in the
invoking shell command — it kills the invoking shell.

### Fallback: static file server (no Worker, no APIs)

```bash
python3 -m http.server 8000
# serves http://127.0.0.1:8000/
```

Verified limits: `index.html` and `js/app.js` return 200, but every
`/api/*` route returns 404 — there is no Worker, no KV, no chat, no proxy,
no feed. Use it only to eyeball static layout; use `local_dev.sh` for
anything real.

## Tests

```bash
node --check js/app.js
node --check scripts/kv-worker.js
node --check tests/test.js
node --test tests/test.js
~/workspace/tools/node20/bin/node --test tests/test.js
```

All three syntax checks must pass and the suite must be green on **both**
Node versions (812/812 at Step 7). After any worker edit, also curl the live
images and JS directly — `node --check` cannot catch runtime typos.

Local runtime harnesses live in `scripts/check_*_runtime.js` (43 of them).
They are local-only helpers, not part of the deploy. A few fail at HEAD for
stale pins / harness bugs (proven pre-existing by running them against an
older tree); a new failure must be classified against HEAD before it is
trusted.

## Deploy — GitHub Actions ONLY

1. Build + test a whole phase locally first, then **one commit + one push**
   (one push → one pipeline run → one deploy). Never `git add -A`; commit
   only the changed files.
2. Push:
   ```bash
   python3 ~/workspace/push_to_github.py
   ```
   A push can be cut by a VM restart or a GitHub 5xx. Verify GitHub `main`
   actually holds the commit and tree before assuming it landed; re-running
   the push script is safe and idempotent.
3. Verify GitHub `main` holds the commit SHA and tree SHA.
4. Mirror-sync GitLab and Bitbucket:
   ```bash
   python3 ~/workspace/gitlab_mirror_sync.py
   python3 ~/workspace/bitbucket_mirror_sync.py
   ```
   Sync first with the old `BASE_COMMIT`, then bump `BASE_COMMIT` in both
   scripts to the new HEAD. A stale `BASE_COMMIT` re-tries creating files
   that already exist on GitLab (400).
5. Poll the GitHub Actions run ("Deploy Ciago OS to Cloudflare Workers")
   to `success` — poll the single-run endpoint
   `/repos/AnujTiwari-SRE/my-portfolio/actions/runs/{id}`.
6. Live-check the actual site (`https://ciago-os.anuj-7af.workers.dev/`):
   home returns 200 and the served `js/app.js` / `css/styles.css` hashes
   match the deployed commit. Do not claim "live" until the run succeeds
   and the live site has been checked. An already-open tab may need a hard
   refresh.

**Never:** `wrangler deploy`, Cloudflare dashboard/API/CLI deploy, direct
remote KV uploads, or manual `scripts/deploy.py` (abandoned — do not revive
it). **Never push while a deploy run is in progress, and never modify the
working tree while a push or mirror sync is running.** Freeze edits while a
deploy runs.

## Troubleshooting

- **Local dev returns 000 / 0 bytes:** see "Port-8787 recovery" above.
  Wrangler boot takes ~70 s; a 000 in the first minute is usually just
  startup, not a hang.
- **Tests pass on Node 24, fail in CI:** the pipeline runs Node 20. Run
  `~/workspace/tools/node20/bin/node --test tests/test.js` locally.
- **Push failed partway (e.g. 500 on one blob):** verify `main` first; if
  it still holds the old commit, re-run `push_to_github.py`.
- **GitLab sync 400s on files that already exist:** `BASE_COMMIT` is stale.
  Set it to the last commit the mirrors actually hold, then sync.
- **Live site shows old code after a deploy:** the live JS/CSS are served
  with `Cache-Control: no-store`; a reload fetches fresh code. Check the
  served file hash before blaming the cache.
- **A new directory under `public/` never appears live:** add it to
  `collect()` in `scripts/make_kv_bulk.py` — the deploy set is an explicit
  allowlist, pinned by a test.

## Rules that govern this repo

- **Deploy only through GitHub Actions.** See above.
- **Jenkins is CI only, never CD.** Jenkins 2.580.3 at
  `http://localhost:8080/jenkins/` (localhost only), job `ciago-os-ci`.
  Manual start only — no autostart, no keep-alive (user decision):
  `nohup ~/jenkins/start.sh >> ~/jenkins/jenkins.log 2>&1 &`.
- **Mail never syncs.** Hard user veto (2026-12-09): the site is public,
  so syncing mail to KV would expose the user's emails to every visitor.
  Mail stays a connect placeholder; no mail data is ever written to KV.
- **Presence is removed.** No online count, no presence writes, no
  terminal `who`, no `/api/os/presence`.
- **No top bar.** The bottom taskbar is the only system bar.
- **Content is JSON-driven.** All content comes from `data/*.json` and the
  real resume; never invent placeholder people, projects, or numbers.
  Where no real data exists, show an honest empty state.
- **Design source is the user's references + real data.** Ciago colours
  (cyan `#22d3ee`, gradient `#22d3ee → #8b5cf6`, dark glass `#232633`),
  the user's own logo and photo. Demo files: copy the layout, keep our
  colours/style.
- **Lag-free on every screen size.** No `backdrop-filter` blur on windows
  or dock, no heavy effect that re-composites over playing video, no new
  per-frame work without a cost check.
- **Confirm before building.** Restate the understanding in the user's
  terms and ask whether to proceed — do not start a new batch unasked.
  Verify locally before deploying ("First check locally after fixing then
  deploy").
