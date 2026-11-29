# Ciago OS 1.0 — Anuj Kumar Tiwari

A portfolio that is a working mini-OS, not a page that looks like one.

**Live concept:** boot → lock (Recruiter / Hacker Mode) → desktop with a real
window manager, terminal, file manager, scheduler playground, playable
projects and hacker challenges. Parrot green/black hacker theme.

## What is inside

- **Terminal** — `help, whoami, neofetch, ls, cd, cat, open <id>, projects, scheduler, git log --career, defend, sudo, matrix, hack`. History (↑), tab completion, helpful errors (`hi` suggests `help`).
- **Files** — `/home/anuj` with `about.txt`, `experience.log`, `skills.json`, `education.txt`, `contact.txt`, `Anuj_Resume.pdf` (real PDF in `public/`), `projects/` with one `.md` per project, and a hidden `.flag.txt`.
- **Projects (8)** — campus-meet (live site), linux-perf-doctor, local-ci, EliteSand / Ciagomem, covestack-cloud, skills (ciago-labs), Shopping-App, contribution-city. Each opens an interactive demo, labelled as a demo where simulated.
- **Scheduler Playground** — fill local first, split splittable jobs, burst to cloud. Verified example: 16 local cores / 44 job cores → $4.40 hybrid vs $7.20 all-cloud, 38.9% saving. “Your browser just became a node.”
- **Hacker Mode** — 3 safe in-OS challenges: find `.flag.txt`, fake IDOR lab (fake data only), `sudo` to root. Unlocks `~/secret/offer-letter.txt` + root badge, saved in localStorage. Recruiter Mode still reaches the resume in 1 click — Hacker Mode never blocks.
- **Open Source** — 11 PRs opened, 1 merged, goal 100 merged. PR board with Merged/Open filter and real PR links.
- **Ciago Technologies** — Founder, 2026–Present, https://ciagotech.com

## Edit content

Everything dynamic lives in `data/*.json` — see `data/README.md`. Edit a
project in `data/projects.json`, reload, done. No build step.

## Run locally

```bash
cd ciago-os-portfolio
python3 -m http.server 8000
# open http://localhost:8000
```

Must be served over HTTP (not `file://`) because the app fetches `data/*.json`.

## Rust (optional)

`rust/os-core/` is a Rust mirror of the scheduler + shell parser.
Cargo was not available in the build environment, so **no WASM was built and
none is shipped** — the site runs on the JS fallback in `js/app.js`.
See `rust/os-core/README.md` for the optional `wasm-pack` steps.

## Deploy (not run yet)

Cloudflare Workers Static Assets via `wrangler.toml` (`ciago-os`) and
`.github/workflows/deploy.yml` (push to `main`). Needs GitHub secrets
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` — no values are stored here.

## Notes / honesty

- Private repos are labelled Private; campus-meet links to its live site, not GitHub.
- LoveZ_Me_Project and Bharat-Health were removed by the user on 2026-11-28.
- EliteSand's README titles it “Ciagomem — SLAE”, so the card shows both names.
- CoveStack is labelled Experimental — no live-infra claim.
- Demos/simulations are labelled as demos. No invented metrics.
