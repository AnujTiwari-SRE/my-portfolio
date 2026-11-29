# data/ — editable content for Ciago OS

Every dynamic piece of the portfolio lives here as JSON. Edit a file,
reload the page — no code changes needed. `js/app.js` fetches these at load.

| File | What it controls |
|---|---|
| `profile.json` | Name, title, summary, email(s), phone, location, resume file |
| `projects.json` | The 8 portfolio projects. Each: `id`, `name`, `slug`, `tagline`, `description`, `stack`, `tags`, `visibility` (`public`/`private`), `githubUrl` (null for private), `liveUrl` (null if none), `demo` (which mini-demo to show), `demoNote` |
| `experience.json` | Jobs, in order. Ciago Technologies (Founder) first, then Jio, Microtex, Synapsesphere. Each: `company`, `role`, `period`, `location`, `points[]` |
| `education.json` | Diploma, B.Tech, CDAC. Each: `course`, `institution`, `location`, `period`, `result` |
| `skills.json` | Grouped skill lists, plus `Leadership and Growth` |
| `socials.json` | GitHub, LinkedIn, Email, Website, Phone links |
| `opensource.json` | `opened`, `merged`, `goalMerged`, `summary`, `allPrsUrl`, `prs[]` — each PR: `number`, `repo`, `title`, `status`, `url` |
| `system.json` | OS name, version, edition, default theme, scheduler example numbers |
| `company.json` | Ciago Technologies: founder, founded, website, products[] |

Rules:
- Never invent a metric or link. Private repos: set `githubUrl` to `null`.
- Live links go in `liveUrl` (campus-meet uses its live site, not GitHub).
- Validate after editing: `python3 -m json.tool data/projects.json`
