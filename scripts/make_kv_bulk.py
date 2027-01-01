#!/usr/bin/env python3
"""Build the KV bulk file for the GitHub Actions deploy of Ciago OS.

Reads the site files and writes kv-bulk-*.json (repo root) in the format
`wrangler kv bulk put` expects: a JSON array of {"key", "value",
"base64": true/false}. The entries are split into several files of
~1MB each instead of one 6MB file: run 2 of the pipeline (2026-11-29)
uploaded a single 6.1MB kv-bulk.json and it only partially applied —
the Gojo video chunks 0-4 landed, js/index/css did not, and the live
site stayed on the old code. Smaller uploads are applied atomically
and fail loudly instead of landing half-way.

Key layout (must match scripts/kv-worker.js exactly):
  - KV key = URL path minus the leading slash. Files under public/ lose
    the public/ prefix: public/assets/bg-assassin.jpg -> assets/bg-assassin.jpg,
    public/icons/ciago-os-logo.png -> icons/ciago-os-logo.png.
  - EXCEPTION: the resume PDF keeps its public/ prefix, because the worker
    hardcodes readChunks("public/Anuj_Resume.pdf") for every .pdf request.
  - Text files (html/css/json/md/txt/svg, licence files) go in as single
    values. Binaries and js/app.js go in as base64 chunks of 60,000 chars
    (key:0, key:1, ...) — the worker reassembles them. js/app.js needs its
    stale single value deleted afterwards (the workflow does that), or the
    single value would shadow the chunks.
  - The three original .mp4s in public/assets/ (8-31MB each) are NOT
    included: the site serves only the transcoded .webm files. They stay
    local and in the user's media library, out of git and out of KV.

Run: python3 scripts/make_kv_bulk.py
"""
import base64
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHUNK = 60_000
# Cap per bulk file (~1MB of values). The KV bulk endpoint applies a
# whole file; a single 6MB file partially applied in run 2, so keep
# each file small enough to land atomically.
FILE_CAP = 900_000

TEXT_EXTS = {".html", ".css", ".json", ".md", ".txt", ".svg", ".xml"}  # .xml added F1 (2026-12-11): public/sitemap.xml
CHUNK_EXTS = {".js", ".jpg", ".jpeg", ".png", ".ttf", ".woff2", ".webm", ".mp4", ".pdf"}


def kv_key(rel):
    """Repo-relative path -> KV key (see module docstring)."""
    if rel == "public/Anuj_Resume.pdf":
        return "public/Anuj_Resume.pdf"
    if rel.startswith("public/"):
        return rel[len("public/"):]
    return rel


def collect():
    """Return the (relative path) deploy set, in a stable order."""
    files = [
        "index.html", "README.md", "css/styles.css", "js/app.js",
        "public/Anuj_Resume.pdf",
    ]
    files += sorted("data/" + p.name for p in (ROOT / "data").glob("*.json"))
    files += ["data/README.md"]
    # SEO discovery files (F1, 2026-12-11): robots + sitemap are real files
    # under public/ and must be collected explicitly, like every other file.
    files += ["public/robots.txt", "public/sitemap.xml"]
    files += sorted("projects/" + p.name for p in (ROOT / "projects").glob("*.md"))
    files += sorted("public/assets/" + p.name for p in (ROOT / "public/assets").glob("bg-*.jpg"))
    files += ["public/assets/itachi.jpg"]
    files += ["public/assets/MyPic.jpeg"]  # Chat UI rebuild: Anuj's photo (right-panel avatar + LinkedIn card)
    files += sorted("public/assets/" + p.name for p in (ROOT / "public/assets").glob("bg-video-*.webm"))
    files += sorted("public/assets/" + p.name for p in (ROOT / "public/assets").glob("bg-video-*.jpg"))
    files += sorted("public/fonts/" + p.name for p in (ROOT / "public/fonts").iterdir() if p.is_file())
    icons = sorted(str(p.relative_to(ROOT)) for p in (ROOT / "public/icons").rglob("*") if p.is_file())
    files += icons
    # Vendored third-party bundles (e.g. CodeMirror 6) — Repair CM6-fix:
    # collect() is an explicit allowlist, NOT a recursive glob of public/,
    # so a new directory under public/ is silently never uploaded until it
    # gets a line here. The 894KB CodeMirror bundle shipped in the CM6 deploy
    # but never reached KV, and the live site served the SPA fallback instead.
    vendor = sorted(str(p.relative_to(ROOT)) for p in (ROOT / "public/vendor").rglob("*") if p.is_file())
    files += vendor
    # Photos app (user, 2026-12-08): the user's real photos under public/photos/.
    files += sorted("public/photos/" + p.name for p in (ROOT / "public/photos").glob("*.jpg"))
    # De-duplicate while keeping order; drop anything that does not exist.
    # Symlink guard (audit 2027-01-01, High): rglob/glob follow symlinks,
    # so a planted symlink like public/icons/evil.svg -> ../../.git/config
    # would be collected and its target uploaded to public KV (in CI that
    # file holds the workflow GITHUB_TOKEN). Reject symlinks outright and
    # require every collected file to resolve inside the repo root.
    root_resolved = ROOT.resolve()
    seen, out = set(), []
    for f in files:
        if f in seen:
            continue
        p = ROOT / f
        if p.is_symlink() or not p.is_file():
            continue
        # Round 2: a symlinked DIRECTORY component (public/fonts ->
        # ../.git) was followed even though the final file was not a
        # symlink. Reject any path with a symlinked component, and
        # anything resolving under .git/.
        parts = pathlib.PurePosixPath(f).parts
        if any((ROOT.joinpath(*parts[:i])).is_symlink() for i in range(1, len(parts))):
            continue
        try:
            rel_resolved = p.resolve().relative_to(root_resolved)
        except ValueError:
            continue
        if rel_resolved.parts and rel_resolved.parts[0] == ".git":
            continue
        seen.add(f)
        out.append(f)
    return out


def build_entries():
    """Return the full list of {"key", "value", "base64"} entries."""
    entries = []
    for rel in collect():
        key = kv_key(rel)
        path = ROOT / rel
        if path.is_symlink():
            raise SystemExit(f"make_kv_bulk: refusing to upload symlink {rel}")
        ext = path.suffix.lower()
        if ext in TEXT_EXTS or (not ext and rel.split("/")[-1].startswith("COPYING")):
            entries.append({"key": key, "value": path.read_text(), "base64": False})
        elif ext in CHUNK_EXTS:
            b64 = base64.b64encode(path.read_bytes()).decode()
            for i in range(0, len(b64), CHUNK):
                entries.append({"key": "%s:%d" % (key, i // CHUNK),
                                "value": b64[i:i + CHUNK], "base64": True})
        else:
            raise SystemExit(f"make_kv_bulk: no rule for {rel} (ext {ext!r}) — add one")
    return entries


def main():
    entries = build_entries()
    assert len(entries) < 10_000, f"{len(entries)} keys exceeds the KV bulk limit"
    assert all(len(e["value"]) <= CHUNK or not e["base64"] for e in entries)
    # Split into ~1MB files (greedy by value length). Remove stale
    # split files first so a smaller new set cannot leave old ones
    # behind for the workflow's kv-bulk-*.json glob.
    for old in ROOT.glob("kv-bulk-*.json"):
        old.unlink()
    files, cur, cur_size = [], [], 0
    for e in entries:
        if cur and cur_size + len(e["value"]) > FILE_CAP:
            files.append(cur)
            cur, cur_size = [], 0
        cur.append(e)
        cur_size += len(e["value"])
    if cur:
        files.append(cur)
    written = []
    for i, part in enumerate(files, 1):
        out = ROOT / f"kv-bulk-{i:02d}.json"
        out.write_text(json.dumps(part))
        assert out.stat().st_size < 1_500_000, f"{out} too large: {out.stat().st_size}"
        written.append(out)
    n_single = sum(1 for e in entries if not e["base64"])
    n_chunk = len(entries) - n_single
    print(f"{len(entries)} entries ({n_single} single values, {n_chunk} chunks) "
          f"in {len(written)} files: "
          + ", ".join(f"{p.name} ({p.stat().st_size} bytes)" for p in written))


if __name__ == "__main__":
    main()
