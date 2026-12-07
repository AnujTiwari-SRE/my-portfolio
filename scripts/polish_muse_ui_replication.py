#!/usr/bin/env python3
"""Splice the muse.ai UI replication chat build into js/app.js + css/styles.css.

- js/app.js: replace the old Chat UI region (from the splice comment to just
  before `async function pkgFetch(q){`) with scripts/chat_muse_src.js.
- css/styles.css: replace from the old Chat UI marker to EOF with
  scripts/chat_muse.css.
- Taskbar icon: APP_ICON_IMG.copilot -> icons/ai-chat-icon.svg (the new
  orange chat-bubble logo replaces the Claude spark everywhere).
- Deploy labels (Feeds card + Project Hub CI/CD tab) name the PREVIOUS
  deploy: "Chat sidebar pages / run 47746366552".
Run from the repo root: python3 scripts/polish_muse_ui_replication.py
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

JS_START_OLD = "/* Chat UI rebuild (Muse shell) \u2014 source spliced into js/app.js."
JS_START_NEW = "/* Chat UI rebuild \u2014 Muse shell (replicates the muse.ai web UI)."
JS_END = "async function pkgFetch(q){"
CSS_MARKER_OLD = "/* ===== Chat UI rebuild \u2014 Muse shell (replaces the old ChatGPT popover) ===== */"
CSS_MARKER_NEW = "/* ===== Chat UI rebuild \u2014 Muse shell (replicates the muse.ai web UI) ===== */"
OLD_RUN = "47720837476"
NEW_RUN = "47746366552"


def fail(msg):
    print("FAIL:", msg)
    sys.exit(1)


def main():
    src_js = (ROOT / "scripts/chat_muse_src.js").read_text(encoding="utf-8")
    src_css = (ROOT / "scripts/chat_muse.css").read_text(encoding="utf-8")
    if "muRenderFeed" not in src_js or "muActivityDetail" not in src_js:
        fail("chat_muse_src.js looks incomplete (missing new pages/detail popup)")
    if "@container (max-width:479px)" not in src_css:
        fail("chat_muse.css looks incomplete (missing phone container query)")

    # ---- js/app.js ----
    app = (ROOT / "js/app.js").read_text(encoding="utf-8")
    start = app.find(JS_START_OLD)
    if start < 0:
        start = app.find(JS_START_NEW)  # already spliced once: re-splice in place
    if start < 0:
        fail("JS splice start marker not found in js/app.js")
    end = app.find(JS_END, start)
    if end < 0:
        fail("JS splice end marker (pkgFetch) not found in js/app.js")
    # The old region ends with a blank line before pkgFetch; keep exactly one.
    new_js = src_js.rstrip("\n") + "\n\n"
    app = app[:start] + new_js + app[end:]

    # Taskbar icon: new orange chat-bubble logo everywhere.
    if "copilot:'icons/claude-spark.svg'" in app:
        app = app.replace("copilot:'icons/claude-spark.svg'",
                          "copilot:'icons/ai-chat-icon.svg'")
    elif "copilot:'icons/ai-chat-icon.svg'" not in app:
        fail("APP_ICON_IMG.copilot anchor not found")

    # Deploy labels name the previous deploy (Chat sidebar pages, run 47746366552).
    if app.count(OLD_RUN) == 5:
        app = app.replace(OLD_RUN, NEW_RUN)
    elif OLD_RUN in app:
        fail("unexpected count of old run id in js/app.js: %d" % app.count(OLD_RUN))
    if "Latest deploy \u2014 Chat UI rebuild is live" in app:
        app = app.replace("Latest deploy \u2014 Chat UI rebuild is live",
                          "Latest deploy \u2014 Chat sidebar pages is live")
    elif "Latest deploy \u2014 Chat sidebar pages is live" not in app:
        fail("Feeds deploy label anchor not found")
    if "Last known deploy: <b>Chat UI rebuild</b>" in app:
        app = app.replace("Last known deploy: <b>Chat UI rebuild</b>",
                          "Last known deploy: <b>Chat sidebar pages</b>")
    elif "Last known deploy: <b>Chat sidebar pages</b>" not in app:
        fail("Project Hub deploy label anchor not found")
    (ROOT / "js/app.js").write_text(app, encoding="utf-8")

    # ---- css/styles.css ----
    css = (ROOT / "css/styles.css").read_text(encoding="utf-8")
    m = css.find(CSS_MARKER_OLD)
    if m < 0:
        m = css.find(CSS_MARKER_NEW)  # already spliced once: re-splice in place
    if m < 0:
        fail("CSS splice marker not found in css/styles.css")
    css = css[:m] + src_css.rstrip("\n") + "\n"
    (ROOT / "css/styles.css").write_text(css, encoding="utf-8")

    # ---- Post-splice assertions ----
    app = (ROOT / "js/app.js").read_text(encoding="utf-8")
    css = (ROOT / "css/styles.css").read_text(encoding="utf-8")
    for bad in ("mu-view-search", "mu-view-projects", "mu-view-artifacts",
                "mu-model", "claude-spark", "muModelPop", "muRenderArtifacts",
                "muRenderProjects", "muRenderSearch", "muLoadArtifacts",
                "muSaveArtifacts", OLD_RUN):
        if bad in app:
            fail("leftover %r in js/app.js after splice" % bad)
        if bad in css and bad != OLD_RUN:
            fail("leftover %r in css/styles.css after splice" % bad)
    for good in ("muRenderFeed", "muRenderIdeas", "muRenderGoals",
                 "muRenderLibrary", "muActivityDetail", "muFilePicker",
                 "muOpenSettings", "icons/ai-chat-icon.svg",
                 "Chat sidebar pages", NEW_RUN):
        if good not in app:
            fail("missing %r in js/app.js after splice" % good)
    for good in (".mu-pill", ".mu-act-det", ".mu-set-layout",
                 "@container (max-width:479px)", "@container (max-width:359px)",
                 ".mu-id-card"):
        if good not in css:
            fail("missing %r in css/styles.css after splice" % good)
    if "backdrop-filter:" in css[css.find(CSS_MARKER_NEW):]:
        fail("backdrop-filter found in the new chat CSS (lag-free rule)")
    print("splice OK: js/app.js + css/styles.css updated")
    print("  chat JS region replaced with scripts/chat_muse_src.js")
    print("  chat CSS region replaced with scripts/chat_muse.css")
    print("  copilot icon -> icons/ai-chat-icon.svg")
    print("  deploy labels -> Chat sidebar pages / run %s" % NEW_RUN)


if __name__ == "__main__":
    main()
