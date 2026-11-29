# Ciago OS — Upgrade TODO (phase by phase)

> ## PIPELINE — SUPERSEDED 2026-11-29 21:36 IST (user decision)
> The old rules below (no GitHub, no Cloudflare API calls until the end,
> no git push before Thursday 2026-12-03) are SUPERSEDED. New method:
> **ONE pipeline on GitHub (second account AnujTiwari-SRE) deploying to
> Cloudflare only.** Repo `AnujTiwari-SRE/my-portfolio`, workflow
> `.github/workflows/deploy.yml`: on push to main it runs tests, uploads
> every site file to the ciago-os-assets KV namespace with one verified
> PUT per key (`scripts/kv_upload.py`), deploys the worker with wrangler,
> then verifies the live site by hash. No approval cards after setup.
> Secrets `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` are set in
> the repo. Mirrors (code only, no pipelines): Bitbucket
> `anujtiwari-sre/ciago-os-portfolio` (pushed + verified 2026-11-29) and
> GitLab `anujtiwari-sre/ciago-os-portfolio` (pushed + verified
> 2026-11-29). **NEVER push to the old account `AnujTiwari-Student`.**
> Pipeline runs: 1 failed (tests pointed at gitignored files), 2 failed
> (verify — `wrangler kv bulk put` half-landed), 3 failed (verify —
> split bulk wrote nothing), **4 SUCCEEDED (2026-11-29 ~22:36 IST)**.
> Root cause of the bulk-put failures was never proven; the per-key
> PUT method is what works. Do not go back to `wrangler kv bulk put`.
>
> ## OLD PIPELINE (2026-11-29 09:45 IST) — kept for history, superseded
> - **No GitHub, ever, in this pipeline.** No `.github/` workflows created, no
>   `github.com` remote, no `git push` to GitHub. GitHub push stays off until
>   Thursday 2026-12-03 at the earliest (and only if the user says so).
> - **Bitbucket** (`bitbucket.org`) is the git remote. Repo URL provided
>   2026-11-29: `https://bitbucket.org/anujtiwari-sre/ciago-os-portfolio.git`
>   (remote `bitbucket` added, fetch + push). No `github.com` remote.
>   GitLab + second-GitHub remotes are Step 5 targets only — not added yet.
> - **Zero Cloudflare API calls** until the Step 3 preview upload.
> - Per-phase: local build + tests + `code-review` skill audit + CodeRabbit CLI
>   review (or the structured self-audit fallback while unauthenticated).
>
> ### Pipeline Step 1 — tools, logo, Step 1 code review (STOP GATE)
> - [x] `code-review` skill: the official Cloudflare skill is
>       `workers-code-review`, installed via skills.sh
>       (`npx skills add cloudflare/cloudflare-docs --skill workers-code-review`)
>       at `.agents/skills/workers-code-review/SKILL.md` (with its companion
>       guides `workers-types.md`, `wrangler-config.md`, `common-patterns.md`).
>       The hand-written fallback I made first was deleted, per the user's
>       instruction — only the official skill is used. Install note: the first
>       attempt timed out after 300s cloning the big cloudflare-docs repo, so
>       it was retried the way the CLI's own error message suggests (a shallow
>       sparse clone of just `.agents/skills`, then `skills add` from that
>       local path). Rules read into context: no `any`, no `as unknown as T`,
>       binding/config consistency, no floating promises, no buffering
>       unbounded data, no hardcoded secrets.
> - [x] CodeRabbit CLI 0.9.7 installed (`~/.local/bin/coderabbit`, alias `cr`),
>       `--version` OK. `auth status`: **signed out** — browser OAuth does NOT
>       work from this environment (`coderabbit auth login` → "Non-interactive
>       environment. Use --api-key"). Sign-in needs an **Agentic API key**
>       (CodeRabbit dashboard → API Keys); the user will share it via the
>       secure flow when ready. Until then the structured self-audit fallback
>       is used instead.
> - [x] Local git repo initialised (`main`, identity set). **Bitbucket remote
>       added 2026-11-29:** `bitbucket https://bitbucket.org/anujtiwari-sre/ciago-os-portfolio.git`.
>       No `github.com` remote.
> - [x] `wrangler.toml`: `preview_urls` is NOT a valid wrangler.toml field — not
>       added. Preview aliases work via the CLI flag at Step 3. NOTE for Step 3:
>       `wrangler.toml` has no `main` entry and no KV binding, so a plain
>       `wrangler versions upload` would deploy static assets only, without
>       `/api/os/*` — needs a decision at Step 3 (add `main` + KV binding, or
>       keep the KV deploy path).
> - [x] Baseline toolchain (honest): bun 1.4.4 exists but there is NO
>       `package.json`, so `bun run typecheck` / `bun test` / `bun run build`
>       do not exist; `tsc` and `wrangler` binaries are missing. Baseline actually
>       run: `node --check` (js + worker) + `node --test` (130 pass) + local
>       serve smoke test — all green.
> - [x] Logo: PNG verified in place + wired (Step 0); SVG copied to
>       `public/icons/ciago-os-logo.svg` (local only, no Cloudflare upload).
> - [x] Structured audit of Step 0+1 vs the skill: 0 `node:*` imports, no new
>       `fetch`, no unescaped `innerHTML`, no unawaited promises, all 13
>       `/api/os/*` routes intact (guardrail test). **1 major finding fixed:**
>       fold top bar overflowed at ~700–839px and clipped the tray (Quick
>       Settings unreachable) — fixed by hiding Search + Mode on fold (Search
>       stays via Ctrl+K / App Grid, Mode via the QS pill); test added, suite
>       green. **Correction (Step 2):** the v21 selector was NOT broken — byte
>       check showed it was already the correct descendant form
>       (`.tb-left .tb-label`); only its breakpoint was wrong (1250px), fixed
>       in Step 2 to 1199px. The earlier "broken selector" note was my misread.
> - [x] `.github/workflows/deploy.yml` exists from before — untouched, nothing
>       new created. Zero Cloudflare API calls in this run. No git push anywhere.
>
> ### Remaining Cloudflare skills (installed 2026-11-29, before Step 2)
> - [x] `npx skills add cloudflare/skills --skill workers-best-practices
>       --skill web-perf --skill wrangler -y` — all three installed untouched
>       at `.agents/skills/workers-best-practices/SKILL.md`,
>       `.agents/skills/web-perf/SKILL.md`, `.agents/skills/wrangler/SKILL.md`
>       alongside `workers-code-review`. Rules applied in Step 2: web-perf CLS
>       (transform/opacity-only animation), no new render-blocking resources,
>       INP (rAF-throttled dock magnification); workers-best-practices (no
>       floating promises, no new fetch, no secrets); wrangler skill read,
>       relevant at the Step 3 preview.
>
> ### Step 2 — macOS spring animations + optional macOS theme (DONE locally, awaiting approval)
> - [x] Spring animations, permanent: window open/close scale-fade
>       `cubic-bezier(0.22,1,0.36,1)` (winIn 380ms, winOut 180ms with a
>       double-close guard); drag float (scale 1.012, shadow
>       `0 28px 60px rgba(0,0,0,0.65)`, velocity tilt capped at 2deg);
>       genie minimize (shrink to the dock, 450ms) with spring-in restore;
>       dock hover magnification (pointer:fine only, rAF-throttled, up to
>       1.32x + lift) + launch bounce. All motion is transform/opacity only
>       (web-perf CLS 0, no new render-blocking resources).
> - [x] Optional macOS theme preset (Settings → Theme → "macOS (optional)",
>       persisted via the existing `ciago_theme` key): traffic lights
>       #ff5f57/#febc2e/#28c840 top-left with ×/−/+ glyphs on titlebar hover,
>       frosted titlebars (blur 20px + saturate), 14px corners, translucent
>       dock, SF typography stack (falls back to system-ui on Linux — SF is
>       not installed here). Default theme unchanged (Fedora Dark).
> - [x] Top-bar selector fix: breakpoint 1250px → 1199px, so labels stay
>       visible on laptops >=1200px and hide below 1200px (selector itself
>       was already correct — see correction above).
> - [x] Tests: 8 new Step 2 tests (incl. a functional 6-tier viewport test:
>       280/359 cover, 360/479 phone, 480/839 fold, 840/1199 tablet,
>       1200/1599 laptop, 1600/3840 desktop). Suite: **138 pass, 0 fail**.
>       `node --check` clean on js + worker; local serve smoke test OK.
> - [x] Audit vs `workers-code-review` + `workers-best-practices` + `web-perf`:
>       no Worker changes, no new fetch, no floating promises, no secrets,
>       no `any`/unsafe casts, all 13 `/api/os/*` routes intact. CodeRabbit
>       review not run — CLI is signed out (needs an Agentic API key, see
>       above); structured audit fallback used.
> - [x] Zero Cloudflare API calls, zero GitHub activity in Step 2. Bitbucket
>       remote added (no push). `.github/` untouched.
> - [x] **STOP GATE passed: user approved Step 2 on 2026-11-29 10:49 IST and
>       said to continue to Step 3. CodeRabbit Agentic API key skipped by the
>       user — structured audit against the 4 installed Cloudflare skills +
>       `node --check` + `node --test` after each phase.**
>
> ### Step 3 — video wallpapers + Guestbook alignment (DONE locally, awaiting approval)
> - [x] Video engine: `<video id="bg-video" autoplay loop muted playsinline
>       preload="metadata">` full-bleed layer (placed before the rain canvas
>       so the canvas draws over it), poster fallback, auto-pause on
>       `document.hidden` and `prefers-reduced-motion: reduce`.
> - [x] Two procedural videos generated locally with ffmpeg 8.1.2 (no remote
>       hotlinking): `bg-video-rain.webm` 371KB (6s, Game-of-Life cells in
>       green) and `bg-video-neon.webm` 286KB (6s, Mandelbrot zoom in blue) +
>       poster frames `bg-video-*.jpg` (~34KB each). Both under the ~900KB /
>       20-chunk KV limit (9 and 7 chunks). First encode ran 1.24MB (too big)
>       and the Mandelbrot `end_x`/`end_y` options don't exist in ffmpeg 8.1
>       — re-encoded at 380k bitrate + light blur; verified 6.0s each.
> - [x] Switcher: QS pill + desktop right-click menu cycle one shared
>       `BG_ORDER` (6 photos + 2 videos); Settings adds Matrix Rain / Neon
>       Grid / Custom video URL (URL persisted in `ciago_bg.videoUrl`).
> - [x] Worker: `.webm`→`video/webm` and `.mp4`→`video/mp4` added to the
>       `types` map (videos serve via the existing chunk path). Upload script
>       `scripts/upload-videos.py` created for the final deploy (not run).
> - [x] Guestbook: `.gb-form` — name/message/Sign share 40px height + 8px
>       radius, centred, gap 10px on ≥640px, stacked full-width below 640px.
> - [x] Tests: 7 new Step 3 tests; 2 stale v23 tests updated (background
>       registry now has 9 entries, one shared cycle order). Suite: **145
>       pass, 0 fail**. `node --check` clean on js + worker; local serve
>       smoke test OK (index 200, served js parses). Note: local serve 404s
>       on `/assets/*` media — pre-existing layout quirk (real files live in
>       `public/assets/`, the KV worker maps the paths); the wallpapers 404
>       locally too. Videos are verified live at the final deploy.
> - [x] Audit vs the 4 skills: no `node:*` imports, no new fetch, no floating
>       promises (`v.play()` promise is caught), no secrets, all 13
>       `/api/os/*` routes intact. Known limitation (noted, not a blocker):
>       videos are served buffered like the existing images/PDF (bounded by
>       the 20-chunk limit), not streamed; and the worker's `no-store` cache
>       policy means the video re-downloads on each load.
> - [x] Zero Cloudflare API calls, zero GitHub activity in Step 3. Version
>       bumped to v27 in index.html.
> - [x] User videos (2026-11-29): Gojo 1080p (desktop) + Data Breach 4K
>       (two variants) saved to `public/assets/`, transcoded to 754KB/747KB
>       WebM (17 chunks each) and wired as presets `video-gojo` /
>       `video-breach`; BG_ORDER is now 10 entries.
> - [x] Notification scrollbar fix (user, 2026-11-29): `.notif-list`
>       scrolls with `scrollbar-width:none` + hidden webkit scrollbar.
> - [x] DND toggle removed from the notification panel (user, 2026-11-29):
>       `#cal-dnd` + `.dnd-switch` CSS gone; Clear stays right-aligned.
>       DND itself still works from Quick Settings.
> - [x] **DEPLOYED + VERIFIED LIVE (2026-11-29 ~22:36–22:38 IST).**
>       Pipeline run 4 succeeded; live hashes match local (js 8fda66d7,
>       index deccdf7b, css 99977db8, Gojo webm a55ba00f 754,480 bytes,
>       served as video/webm). Browser check (Env 2): ALL 3 PASS — Gojo
>       video actually playing in the OS (frames differ), notification
>       list scrolls with no visible scrollbar, DND toggle gone (only
>       right-aligned Clear). Suite: 146 pass, 0 fail.
> - [ ] **STOP GATE: user approves before Step 4.**
>
> ### Step 5 targets (user, 2026-11-29 10:38 IST — spec truncated, full text pending)
> - Bitbucket: `https://bitbucket.org/anujtiwari-sre/ciago-os-portfolio` (remote
>   already added, `.git` form). GitLab: `https://gitlab.com/anujtiwari-sre/ciago-os-portfolio`.
>   Second GitHub: `https://github.com/AnujTiwari-SRE/my-portfolio`.
> - **Account isolation: NEVER push to the old `AnujTiwari-Student` account.**
>   The Thursday 2026-12-03 embargo was for the old account; the second
>   account (`AnujTiwari-SRE`) is explicitly authorised by the user for Step 5.
> - The user has all 3 API tokens and will share them with prior permission
>   when the push step comes — do NOT ask for them now; no push happens
>   before Step 5C. Step 5 runs only after Steps 3–4, phase by phase.
>
> ### Pipeline Step 2 — per-phase local audit & CodeRabbit review (starts only after confirmation)
> - [ ] After each phase: local checks + skill audit + 1 CodeRabbit pass (or
>       structured self-audit fallback while unauthenticated). Fix all
>       critical/major findings, re-run checks.
>
> ### Pipeline Step 3 — packaging, Bitbucket push, single preview upload
> - [ ] `HOW_TO_RUN.md` + clean `../ciago-os-clean.zip`.
> - [ ] Verify remote is Bitbucket-only, commit, `git push -u bitbucket main`.
> - [ ] One `wrangler versions upload --preview-alias preview`; output the
>       preview URL + branch status + zip path. Production deploy only after the
>       user tests the preview.

> Rule: a phase is DONE only when **all tests pass** (`node --check` + `node --test`),
> the build is verified live (hash check + browser check), **and Anuj approves the changes**.
> Deploy is now automatic: push to GitHub main (`~/workspace/push_to_github.py`)
> and the Actions pipeline deploys to Cloudflare (per-key KV PUTs +
> wrangler worker deploy + hash verify). The old `scripts/deploy.py`
> manual route is abandoned; do not use `wrangler kv bulk put` (failed
> runs 2–3, root cause unproven).
>
> **Execution rules (user, 2026-11-29 09:18 IST — overrides the per-phase deploy habit):**
> - **No Cloudflare API calls until the very end.** Finish 100% of file edits,
>   local builds and verification locally first. No `wrangler deploy`, no
>   `cloudflare execute` calls mid-phase (rate limits).
> - **One single final deploy** to Cloudflare Workers at the very end, then one
>   live-URL verification. Per-phase browser checks therefore also happen at
>   the end, against the final deploy.
> - Live-site state during the build: the site stays on the last deployed
>   version until that final deploy. If a deploy is interrupted mid-way, judge
>   by live hash; a timed-out chunk PUT may or may not have landed — verify
>   with `curl` + `node --check`, never by script output.

## Honest stack notes (read before starting a phase)

- This project is **plain HTML/CSS/JS** (`index.html`, `css/styles.css`, `js/app.js`,
  `data/*.json`) + a Cloudflare Worker (`scripts/kv-worker.js`). There is **no**
  `bun run dev`, `bun run typecheck`, `tsc`, `bun run build`, `src/lib/vfs.ts`,
  `wrangler.toml` build pipeline, and no React. Where the spec says `bun`/`tsc`/
  `useViewportProfile()`, the equivalent here is:
  - typecheck/build → `node --check js/app.js` + `node --check scripts/kv-worker.js`
  - tests → `node --test tests/test.js` (suite must stay green)
  - dev server → `python3 -m http.server 8000` in the project root
  - deploy → `python3 scripts/deploy.py [--no-worker]`, then live sha256 verify
    (KV is eventually consistent: wait ~2 min, judge by hash, never by script output)
  - `useViewportProfile()` → a plain-JS `viewportProfile()` in `js/app.js`
    (single-file app; no new script tags without a deploy + index change).
- **Backend is KV only** (namespace `ciago-os-assets`); there is no D1.
  Presence = KV heartbeat + polling (no Durable Objects).
- Existing `/api/os/*` routes (do NOT break): `sysinfo, guestbook, net, mail,
  presence, wall, ip, pkg, ai, sec, journal, snapshot, feed`. New routes go
  strictly under `/api/os/*`. `scripts/kv-worker.js` changes need a worker
  redeploy (`scripts/deploy-worker.py` or full `deploy.py`).
- Data is dynamic: resume/profile/projects/skills live in `data/*.json`
  (fetched at load). Edit JSON → redeploy → site updates.
- Reference screenshots from the user: GNOME Universal Access panel (mobile)
  and GNOME Settings Wi-Fi panel — targets for Step 6 and Settings Phase 2.

## Step 0 — Non-destructive audit, guardrails & logo integration
- [x] Audit: `/api/os/*` routes listed above; worker untouched in this step.
- [x] Logo: `public/icons/ciago-os-logo.png` (backgroundless PNG, resized 2048→512),
      uploaded to KV via `scripts/upload-logo.py`.
- [x] Logo rendered: top-left `Ciago OS` pill (18×18, rounded), GDM lock screen,
      boot splash, About window (72×72), `index.html` favicon + OpenGraph tags.
- [x] Mode switcher pill (`Recruiter` | `Hacker`) in top bar + Quick Settings.
      Hacker → Kali Terminal with `fastfetch` pre-run. Recruiter → README with
      quick actions (Open Resume PDF, Open Projects).
- [x] Tests green (122 pass, 0 fail) + local serve smoke test OK.
- [ ] **Live deploy + browser check + Anuj approval — deferred to the single
      final deploy (per the 2026-11-29 no-CF-until-end rule).**
- NOTE (2026-11-29): the v26 deploy attempt died on the js chunk :0 PUT (300s
  timeout). Live js verified afterwards by read-only curl: still clean v25
  (sha256 00796821, parses), so the site is NOT broken. Live index+css are
  v26: the logo already shows on boot splash + lock screen, but the mode pill
  is visible and inert until the final deploy uploads the v26 js.

## Step 1 — Universal multi-device & form-factor architecture
- [x] `viewportProfile()` engine (`resize`, `visualViewport`, `orientationchange`,
      media queries); profiles: cover foldable 280–359, phone 360–479,
      unfolded foldable/mini-tablet 480–839, tablet 840–1199, laptop 1200–1599,
      desktop/ultrawide 1600–3840+. Sets `body[data-vp]` + `body[data-dual]`.
- [x] Cover: top bar shows only logo + centred clock + tray (menus/search/
      Copilot/mode hidden; App Grid is the launcher drawer). Phone: search/
      Copilot/mode hidden too. Safe areas (`env(safe-area-inset-*)`) + `100dvh`.
- [x] Desktop icons: 2-col grid on cover, 3-col phone (4-col from 400px);
      icon drag disabled in grid mode. CIAGO EDGE card: bottom sheet above the
      dock on small profiles, collapsed by default, tap header to expand.
- [x] Windows open as full sheets on cover (top 30 / bottom 60) and phone
      (top 32 / bottom 66, rounded-t-2xl), 44px touch targets, 12px terminal
      mono, tappable command-chip row (help, fastfetch, git status, kiri ps,
      btop, clear — `kiri`/`btop` chips print "command not found" until Step 4
      ships those commands), file layout stacks vertically on phone.
- [x] Fold: dual-screen detection (`horizontal-viewport-segments: 2`) — windows
      stay in the left segment, never straddle the crease; 50/50 snap = existing
      left/right halves; icons left column + Conky top-right are the defaults.
- [x] Tablet: 20px resize grip on every window (hidden on touch-sheet
      profiles). `clampWindows()` keeps titlebars reachable after rotation/fold.
- [x] Ultrawide ≥1920px: windows spawn inside a centred 1440px reference frame;
      3-column tiling via edge snap (left/right thirds, top edge = centre third);
      fluid `clamp()` chrome scaling.
- [x] Tests green (130 pass, 0 fail — incl. a functional boundary test that
      evals `viewportProfile` at 14 widths) + local serve smoke test OK.
- [ ] **Live deploy + browser checks at 320/390/712/820/1024/1440/2560 +
      Anuj approval — deferred to the single final deploy.**
- Known gap: zero-horizontal-overflow is asserted by CSS (`overflow-x:hidden`
  on html/body) — the real check needs the browser pass at the end.

## Step 2 — Default macOS spring animations + optional macOS theme
- [ ] Permanent GPU spring animations (window open/close, drag float, genie
      minimize/restore, dock magnification + launch bounce). No off-switch.
- [ ] Optional `macOS` theme (traffic-light controls, frosted titlebars, 14px
      corners, macOS dock glass, SF typography) alongside Fedora Dark/Light.
- [ ] Tests green + live verify + browser check + **Anuj approval**

## Step 3 — Video wallpapers + Guestbook alignment fix
- [ ] Video wallpaper engine (`<video autoplay loop muted playsinline>`,
      poster fallback, pause when `document.hidden` or reduced-motion).
- [ ] Wallpaper switcher (Quick Settings / right-click): static + video presets
      + custom `.mp4`/`.webm` URL input.
- [ ] Guestbook form row: name + message + Sign share `h-10`, `rounded-lg`,
      `items-center`, `gap-2.5` on ≥640px; stacked on <640px.
- [ ] Tests green + live verify + browser check + **Anuj approval**

## Step 4 — Terminal tools (`git`, `kiri`, `curl`) & DevSecOps
- [ ] `git` (status/log/branch/remote/diff/clone into VFS), `kiri` (ps/images/
      run/stop/logs/k8s status|up, synced with CoveStack + System Monitor),
      `curl` (`-I`, `-s`, `ifconfig.me`, proxied `/api/os/net`).
- [ ] `btop`/`htop` interactive process monitor (sparklines, process table,
      kill, `q` exit).
- [ ] Hidden 3-step CTF (`/etc/shadow.bak` → `nmap localhost` 9090/tcp → `jwt
      decode` → `su root` → root badge + secret wallpaper).
- [ ] Lo-fi synth (Web Audio, dock disc icon + top-bar media pill) + Ctrl+K
      index (Apps, Files, Commands, Projects, Copilot Q&A).
- [ ] Tests green + live verify + browser check + **Anuj approval**

## Step 5 — Built-in browser & engineering sandboxes
- [ ] `Ciago Browser` (tabs, back/forward/reload/home, URL bar, bookmark pills,
      sandboxed iframe + blocked-framing preview card + Open Externally).
- [ ] DB Studio (EliteQL/SQL runner + benchmark histogram ops/sec, p50/p95/p99).
- [ ] CoveStack mini cloud control plane (Droplets/k3d nodes, VPC CIDRs, health).
- [ ] Native PDF viewer (Evince-style) for Resume.pdf (zoom, jump links, download).
- [ ] Tests green + live verify + browser check + **Anuj approval**

## Step 6 — Accessibility, scrollbar-free notifications & shell polish
- [ ] Notification list scrollable with hidden scrollbar.
- [ ] Universal Access panel (top-bar icon): all 10 toggles + Accessibility
      Settings, persisted in `localStorage` (High Contrast, Zoom, Large Text,
      Screen Reader via speechSynthesis, Screen Keyboard, Visual Alerts,
      Sticky Keys, Slow Keys, Bounce Keys, Mouse Keys).
- [ ] Active app menu (focused window icon + title, New/Minimize/Maximize/Close),
      running dots, `1 • 2` workspace switcher (Ctrl+Alt+←/→).
- [ ] Tests green + live verify + browser check + **Anuj approval**

## Step 7 — Verification, HOW_TO_RUN.md & clean .zip (NO git push)
- [ ] Full verification pass (tests, live hashes, layout at all sizes, `/api/*`).
- [ ] `HOW_TO_RUN.md` (prereqs, local preview, deploy — adapted to this stack:
      Node ≥20, `python3 -m http.server`, `scripts/deploy.py`).
- [ ] Clean `../ciago-os-clean.zip` (excl. node_modules, .git, .wrangler, dist,
      .next, .cache, *.log, .DS_Store). Print exact path. **No `git push`.**
- [ ] **Anuj approval**

## Add-on: Full 21-panel interactive GNOME Settings (preserve existing)
- [ ] Phase 1 — Two-column / mobile drill-down shell; Appearance default open;
      every existing control + localStorage key preserved.
- [ ] Phase 2 — Wi-Fi/Network, Bluetooth, Displays, Sound, Power, Color.
- [ ] Phase 3 — Multitasking, Apps, Notifications, Search, Online Accounts,
      Sharing, Wellbeing, Printers.
- [ ] Phase 4 — Mouse & Touchpad, Keyboard, Accessibility, Privacy & Security,
      System drill-down sub-pages (Region, Date & Time, Users, Remote Desktop,
      SSH, About, Software Updates).
- [ ] Phase 5 — Final verification + regenerate clean .zip. **No `git push`.**
- [ ] Each phase: tests green + **Anuj approval** before the next starts.
